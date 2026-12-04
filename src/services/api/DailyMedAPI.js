import axios from 'axios';
import RateLimitService from '../RateLimitService';
import {
  USER_AGENT,
  normalizeProduct,
  parseIngredientsList,
} from '../../models/Product';

const OPENFDA_LABEL_URL = 'https://api.fda.gov/drug/label.json';
const DAILYMED_SPLS_URL = 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json';
const REQUEST_TIMEOUT_MS = 8000;

const client = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
  },
});

function isNetworkFailure(error) {
  if (!error) return false;
  if (!error.response) return true;
  if (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.code === 'ETIMEDOUT') {
    return true;
  }
  const status = error.response.status;
  return status >= 500 || status === 429;
}

function toNetworkError(error, source) {
  const err = new Error(`Network error in ${source}: ${error.message || 'request failed'}`);
  err.isNetworkError = true;
  err.code = 'NETWORK_ERROR';
  err.cause = error;
  return err;
}

function cleanTextBlock(text, maxLength = 420) {
  if (typeof text !== 'string') return '';
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 1).trim()}…`;
}

function formatDrugTitle(rawTitle) {
  const trimmed = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  // Convert shouting ALL-CAPS FDA/DailyMed labels to clean Title Case while preserving acronyms
  if (trimmed === trimmed.toUpperCase() && trimmed.length > 4) {
    return trimmed
      .toLowerCase()
      .replace(/(^|[\s\-\/(\[])([a-záéíóúñ])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
  }
  return trimmed;
}

class DailyMedAPI {
  /**
   * Normalizes a 12-digit pharma UPC starting with '3' (or 13-digit EAN starting with '03')
   * into its 10-digit NDC, or returns an already-formatted 10/11-digit NDC.
   */
  normalizeBarcodeToNdc(barcode) {
    const raw = String(barcode || '').trim();
    if (!raw) return null;

    // Preserve valid hyphenated NDC directly (e.g. 0045-0449-09)
    if (/^\d{4,5}-\d{3,4}-\d{1,2}$/.test(raw)) {
      return raw;
    }

    const digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('3')) {
      // Standard GS1 US drug UPC-A: '3' + 10-digit NDC + 1 check digit
      return digits.slice(1, 11);
    }
    if (digits.length === 13 && digits.startsWith('03')) {
      // EAN-13 prefixed version of US drug UPC-A: '03' + 10-digit NDC + 1 check digit
      return digits.slice(2, 12);
    }
    if (digits.length === 10 || digits.length === 11) {
      return digits;
    }

    return null;
  }

  async getProductByBarcode(barcode) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    let openFdaNetworkError = null;
    let openFdaResponded = false;

    // 1. Primary lookup: OpenFDA Drug Label API by UPC
    try {
      await RateLimitService.checkRateLimit('OpenFDA');
      const fdaProduct = await this.lookupOpenFDA(cleanBarcode);
      openFdaResponded = true;
      if (fdaProduct) return fdaProduct;
    } catch (error) {
      if (error.code === 'RATE_LIMIT_EXCEEDED') {
        // Proceed to DailyMed fallback
      } else if (error.isNetworkError) {
        openFdaNetworkError = error;
      }
    }

    // 2. Fallback lookup: DailyMed v2 SPL API by normalized NDC
    const normalizedNdc = this.normalizeBarcodeToNdc(cleanBarcode);
    if (normalizedNdc) {
      try {
        const dailyMedProduct = await this.lookupDailyMed(cleanBarcode, normalizedNdc);
        if (dailyMedProduct) return dailyMedProduct;
        return null;
      } catch (error) {
        if (error.isNetworkError && (openFdaNetworkError || !openFdaResponded)) {
          throw error;
        }
        return null;
      }
    }

    // If OpenFDA failed with a network error and DailyMed was not applicable for this barcode
    if (openFdaNetworkError) {
      throw openFdaNetworkError;
    }

    return null;
  }

  async lookupOpenFDA(barcode) {
    const safeBarcode = barcode.replace(/["\\]/g, '');
    const searchExpr =
      safeBarcode.length === 13 && safeBarcode.startsWith('0')
        ? `openfda.upc:"${safeBarcode}" OR openfda.upc:"${safeBarcode.slice(1)}"`
        : `openfda.upc:"${safeBarcode}"`;

    try {
      const response = await client.get(OPENFDA_LABEL_URL, {
        params: {
          search: searchExpr,
          limit: 1,
        },
      });

      const label = response.data?.results?.[0];
      if (!label) return null;

      return this.transformOpenFDALabel(label, barcode);
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      if (isNetworkFailure(error)) {
        throw toNetworkError(error, 'OpenFDA');
      }
      return null;
    }
  }

  async lookupDailyMed(barcode, normalizedNdc) {
    try {
      const response = await client.get(DAILYMED_SPLS_URL, {
        params: { ndc: normalizedNdc },
      });

      const entries = response.data?.data;
      if (!Array.isArray(entries) || entries.length === 0) {
        return null;
      }

      return this.transformDailyMedSPL(entries[0], barcode);
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      if (isNetworkFailure(error)) {
        throw toNetworkError(error, 'DailyMed');
      }
      return null;
    }
  }

  transformOpenFDALabel(label, barcode) {
    const openfda = label.openfda || {};
    const rawName =
      openfda.brand_name?.[0] ||
      openfda.generic_name?.[0] ||
      openfda.substance_name?.[0] ||
      '';

    const name = formatDrugTitle(rawName);
    if (!name) return null;

    const brand =
      formatDrugTitle(openfda.manufacturer_name?.[0]) || 'Laboratorio farmacéutico';

    const purposeText = Array.isArray(label.purpose)
      ? cleanTextBlock(
          label.purpose
            .join('; ')
            .replace(/^purpose\s*[:\-]?\s*/i, ''),
          180
        )
      : '';

    const activeIngredients = this.parseOpenFDAActiveIngredients(label, purposeText);

    const rawInactive = Array.isArray(label.inactive_ingredient)
      ? label.inactive_ingredient.join(', ')
      : '';
    const cleanedInactive = rawInactive.replace(/^inactive\s+ingredients?\s*[:\-]?\s*/i, '');
    const ingredients = parseIngredientsList(cleanedInactive);

    const rawWarnings = [
      ...(Array.isArray(label.boxed_warning) ? label.boxed_warning : []),
      ...(Array.isArray(label.warnings) ? label.warnings : []),
    ];

    const warnings = rawWarnings
      .map((w) => cleanTextBlock(String(w || '').replace(/^warnings?\s*[:\-]?\s*/i, ''), 320))
      .filter(Boolean)
      .slice(0, 5);

    const rawDosage = Array.isArray(label.dosage_and_administration)
      ? label.dosage_and_administration.join(' ')
      : '';
    const dosage = cleanTextBlock(
      rawDosage.replace(/^(directions|dosage\s+and\s+administration)\s*[:\-]?\s*/i, ''),
      450
    ) || null;

    return normalizeProduct({
      id: barcode,
      barcode,
      name,
      brand,
      image_url: null,
      category: 'medicamento',
      source: 'OpenFDA',
      details: {
        activeIngredients,
        ingredients,
        warnings,
        dosage,
      },
    });
  }

  parseOpenFDAActiveIngredients(label, defaultPurpose = '') {
    const results = [];
    const seen = new Set();

    const addItem = (name, concentration, purpose) => {
      const cleanName = formatDrugTitle(String(name || '').trim());
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      results.push({
        name: cleanName,
        concentration: concentration || 'No especificada',
        purpose: purpose || defaultPurpose || 'Principio activo',
      });
    };

    if (Array.isArray(label.active_ingredient)) {
      for (const block of label.active_ingredient) {
        const cleaned = String(block || '')
          .replace(/^active\s+ingredients?\s*(\([^)]*\))?\s*[:\-]?\s*/i, '')
          .trim();

        if (!cleaned) continue;

        // Split multi-ingredient lines when separated by newlines or semicolons
        const parts = cleaned.split(/[;\n\r]+/).map((p) => p.trim()).filter(Boolean);
        for (const part of parts) {
          const concMatch = part.match(/(\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|%|iu|ui)(?:\s*\/\s*\d*\s*(?:ml|g|tablet|capsule))?)/i);
          const concentration = concMatch ? concMatch[1].trim() : 'No especificada';
          const strippedName = part
            .replace(concMatch ? concMatch[0] : '', '')
            .replace(/\s*\.\s*$/, '')
            .replace(/\s+/g, ' ')
            .trim();

          addItem(strippedName || part, concentration, defaultPurpose);
        }
      }
    }

    // Fallback to openfda.substance_name if active_ingredient text wasn't structured
    if (results.length === 0 && Array.isArray(label.openfda?.substance_name)) {
      for (const substance of label.openfda.substance_name) {
        addItem(substance, 'No especificada', defaultPurpose);
      }
    }

    return results;
  }

  transformDailyMedSPL(spl, barcode) {
    if (!spl || !spl.title) return null;

    const rawTitle = String(spl.title).trim();

    // DailyMed SPL titles usually end with "[LABELER NAME]"
    const labelerMatch = rawTitle.match(/\[([^\]]+)\]\s*$/);
    const brand = labelerMatch
      ? formatDrugTitle(labelerMatch[1])
      : 'Laboratorio registrado (DailyMed)';

    const titleWithoutLabeler = rawTitle.replace(/\s*\[[^\]]+\]\s*$/, '').trim();
    const name = formatDrugTitle(titleWithoutLabeler || rawTitle);

    // Active substances are typically inside parentheses in DailyMed titles, e.g. "TYLENOL (ACETAMINOPHEN) TABLET"
    const activeIngredients = [];
    const parenMatch = titleWithoutLabeler.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1]) {
      const substances = parenMatch[1].split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
      for (const sub of substances) {
        activeIngredients.push({
          name: formatDrugTitle(sub),
          concentration: 'Ver envase',
          purpose: 'Principio activo registrado en DailyMed',
        });
      }
    }

    return normalizeProduct({
      id: barcode,
      barcode,
      name,
      brand,
      image_url: null,
      category: 'medicamento',
      source: 'DailyMed',
      details: {
        activeIngredients,
        ingredients: [],
        warnings: ['Consulte el prospecto oficial y siga estrictamente las indicaciones de su médico o químico farmacéutico.'],
        dosage: null,
      },
    });
  }
}

export default new DailyMedAPI();
