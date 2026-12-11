import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';

const DOC_TABS = [
  { key: 'privacy', label: 'Privacidad', icon: 'shield' },
  { key: 'terms', label: 'Términos', icon: 'file-text' },
  { key: 'disclaimer', label: 'Aviso Médico', icon: 'info' },
];

const showAlert = (title, message) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const LegalScreen = ({ route }) => {
  const initialDoc = route?.params?.doc;
  const validInitial = DOC_TABS.some((t) => t.key === initialDoc) ? initialDoc : 'privacy';
  const [activeDoc, setActiveDoc] = useState(validInitial);
  const scrollRef = useRef(null);

  useEffect(() => {
    const paramDoc = route?.params?.doc;
    if (paramDoc && DOC_TABS.some((t) => t.key === paramDoc)) {
      setActiveDoc(paramDoc);
    }
  }, [route?.params?.doc]);

  const handleTabChange = (docKey) => {
    setActiveDoc(docKey);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const openExternalUrl = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showAlert('No se pudo abrir el enlace', `Puedes visitarlo directamente en: ${url}`);
      }
    } catch (error) {
      showAlert('Error al abrir enlace', `Intenta acceder manualmente a: ${url}`);
    }
  };

  const renderSection = (title, body) => (
    <View style={styles.sectionCard} key={title}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionBody}>{body}</Text>
    </View>
  );

  const renderPrivacy = () => (
    <View>
      <View style={styles.docHeader}>
        <View style={styles.docIconBadge}>
          <Feather name="shield" size={22} color={colors.primary} />
        </View>
        <View style={styles.docHeaderText}>
          <Text style={styles.docTitle}>Política de Privacidad</Text>
          <Text style={styles.docMeta}>Errejota SpA · Vigente 2026</Text>
        </View>
      </View>

      {renderSection(
        '1. Enfoque local primero (Local-First) y Ley 21.719',
        'En línea con los principios de minimización y privacidad desde el diseño de la Ley N.º 21.719 sobre Protección de Datos Personales en Chile, SaludAppble almacena tus preferencias sensibles del Perfil de Salud, historial de escaneos, despensa, productos favoritos y búsquedas recientes exclusivamente de forma local en tu dispositivo mediante almacenamiento interno (AsyncStorage). No requerimos registro de cuenta ni vendemos, alquilamos, cedemos o compartimos tus datos con aseguradoras (ISAPRE/FONASA), laboratorios ni terceros para fines comerciales o de perfilamiento.'
      )}

      {renderSection(
        '2. Uso de la cámara',
        'El acceso a la cámara se utiliza estrictamente en tu dispositivo para leer y decodificar códigos de barras en tiempo real. SaludAppble no toma, guarda ni envía fotografías ni video de tu cámara a servidores externos.'
      )}

      {renderSection(
        '3. Compras y suscripciones (RevenueCat)',
        'Las suscripciones a SaludAppble Pro se gestionan a través de Apple App Store o Google Play y se validan mediante RevenueCat utilizando identificadores y recibos anónimos de compra. SaludAppble nunca tiene acceso a tus datos financieros, tarjetas ni contraseñas de tienda.'
      )}

      {renderSection(
        '4. Consultas a APIs públicas de terceros',
        'Cuando escaneas un código de barras o realizas una búsqueda por nombre, la aplicación envía únicamente el código o texto consultado a fuentes públicas abiertas —Open Food Facts, Open Beauty Facts, OpenFDA/DailyMed (aplicable únicamente a códigos OTC de Estados Unidos) y Wikipedia— con el solo fin de recuperar información pública de productos e ingredientes. Tus preferencias del Perfil de Salud se evalúan localmente en tu dispositivo y no se envían a estas fuentes públicas.'
      )}

      {renderSection(
        '5. Telemetría técnica anónima y cobertura de escaneo (opcional)',
        'Cuando se habilita mediante configuración de despliegue, SaludAppble puede enviar telemetría técnica estrictamente anónima para mejorar la estabilidad y la cobertura de productos chilenos: reportes de fallos técnicos (stacktrace, plataforma y versión de la app) mediante Sentry, y eventos agregados de cobertura de escaneo (scan_hit, scan_not_found, scan_network_error y búsquedas sin texto personal) mediante PostHog, asociados únicamente a un identificador local aleatorio y reiniciable. En cumplimiento estricto de la Ley N.º 21.719, ningún identificador personal (nombre, correo, teléfono ni IP) ni ningún dato de tu Perfil de Salud (diabetes, hipertensión, celiaquía, intolerancias, embarazo u otras preferencias) sale jamás de tu dispositivo; todo envío técnico es depurado automáticamente antes de transmitirse. Si estos servicios no están configurados, no se realiza ningún envío remoto y las métricas permanecen 100% locales en tu equipo.'
      )}

      {renderSection(
        '6. Control, derechos ARCO y eliminación de datos',
        'En concordancia con la Ley N.º 21.719, mantienes control directo sobre tu información en el dispositivo: puedes eliminar tu historial completo o elementos individuales desde la pestaña Historial, limpiar búsquedas recientes desde Buscar, reiniciar los contadores locales de cobertura y modificar o desactivar tu Perfil de Salud en Ajustes en cualquier momento. Al desinstalar SaludAppble, todos los datos almacenados localmente en el dispositivo se eliminan de forma permanente.'
      )}

      <View style={styles.linkCard}>
        <View style={styles.linkCardInfo}>
          <Text style={styles.linkCardTitle}>Contacto de Privacidad</Text>
          <Text style={styles.linkCardSubtitle}>
            Errejota SpA · Valdivia, Chile · founder@errejota.tech
          </Text>
        </View>
        <TouchableOpacity
          style={styles.linkButton}
          onPress={() => openExternalUrl('mailto:founder@errejota.tech?subject=Privacidad%20SaludAppble')}
          activeOpacity={0.8}
        >
          <Feather name="mail" size={16} color={colors.white} />
          <Text style={styles.linkButtonText}>Escribir</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTerms = () => (
    <View>
      <View style={styles.docHeader}>
        <View style={styles.docIconBadge}>
          <Feather name="file-text" size={22} color={colors.primary} />
        </View>
        <View style={styles.docHeaderText}>
          <Text style={styles.docTitle}>Términos de Uso (EULA)</Text>
          <Text style={styles.docMeta}>Errejota SpA · Valdivia, Chile</Text>
        </View>
      </View>

      {renderSection(
        '1. Licencia de uso',
        'Al descargar o utilizar SaludAppble aceptas estos Términos de Uso. Errejota SpA te concede una licencia personal, limitada, no exclusiva, intransferible y revocable para utilizar la aplicación en dispositivos compatibles exclusivamente para uso informativo personal.'
      )}

      {renderSection(
        '2. Suscripciones auto-renovables (SaludAppble Pro)',
        'SaludAppble ofrece funciones opcionales mediante suscripción auto-renovable (SaludAppble Pro) facturada directamente a través de tu cuenta de Apple App Store o Google Play:\n\n• El cargo se realiza en tu cuenta de la tienda al confirmar la compra.\n• La suscripción se renueva automáticamente por el mismo período y precio salvo que desactives la renovación automática al menos 24 horas antes del vencimiento del ciclo actual.\n• Puedes administrar o cancelar tu suscripción en cualquier momento desde la configuración de tu cuenta en App Store / Google Play o usando "Gestionar Suscripción" en Ajustes.\n• Si reinstalas la app o cambias de dispositivo con la misma cuenta, utiliza "Restaurar Compras" en Ajustes para recuperar tu acceso sin cargos adicionales.'
      )}

      {renderSection(
        '3. Propiedad intelectual',
        'La marca SaludAppble, el diseño de interfaz, logotipos, código fuente y lógica de presentación son propiedad intelectual de Errejota SpA. Los datos descriptivos de productos e ingredientes pertenecen a sus respectivas bases públicas abiertas y se exhiben respetando sus licencias de atribución.'
      )}

      {renderSection(
        '4. Uso aceptable y disponibilidad',
        'Te comprometes a no realizar ingeniería inversa no autorizada, extracción automatizada masiva (scraping), suplantación ni intentos de eludir los controles de suscripción o límites de uso. La aplicación se proporciona "tal cual" y depende de la disponibilidad de las bases de datos públicas externas.'
      )}

      <View style={styles.linkCard}>
        <View style={styles.linkCardInfo}>
          <Text style={styles.linkCardTitle}>Errejota SpA</Text>
          <Text style={styles.linkCardSubtitle}>
            Consultas legales y soporte técnico en errejota.tech
          </Text>
        </View>
        <TouchableOpacity
          style={styles.linkButton}
          onPress={() => openExternalUrl('https://errejota.tech')}
          activeOpacity={0.8}
        >
          <Feather name="external-link" size={16} color={colors.white} />
          <Text style={styles.linkButtonText}>Visitar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderDisclaimer = () => (
    <View>
      <View style={styles.docHeader}>
        <View style={[styles.docIconBadge, { backgroundColor: colors.status.warningBg }]}>
          <Feather name="alert-triangle" size={22} color={colors.status.warning} />
        </View>
        <View style={styles.docHeaderText}>
          <Text style={styles.docTitle}>Aviso Médico y Fuentes</Text>
          <Text style={styles.docMeta}>Transparencia de datos y límites</Text>
        </View>
      </View>

      <View style={styles.warningCallout}>
        <Text style={styles.warningCalloutTitle}>
          SaludAppble no proporciona asesoramiento médico
        </Text>
        <Text style={styles.warningCalloutBody}>
          Toda la información mostrada —incluyendo puntuaciones, sellos nutricionales estimados, alertas de tu Perfil de Salud y análisis de ingredientes— es estrictamente informativa y orientativa. No constituye diagnóstico médico, prescripción ni reemplaza la orientación de un médico, nutricionista, dermatólogo o químico farmacéutico.
        </Text>
      </View>

      {renderSection(
        '1. Fuentes públicas de datos y alcance territorial',
        '• Open Food Facts: catálogo abierto y colaborativo de alimentos, tablas nutricionales, aditivos y alérgenos.\n• Open Beauty Facts: base abierta de cosméticos y cuidado personal con listados de ingredientes.\n• OpenFDA y DailyMed (NLM/NIH): aplican únicamente a códigos de barras de medicamentos de venta libre (OTC) de Estados Unidos; no cubren ni sustituyen el registro oficial del Instituto de Salud Pública de Chile (ISP) para medicamentos comercializados en Chile.\n• Wikipedia: resúmenes enciclopédicos de contexto general para ingredientes.'
      )}

      {renderSection(
        '2. Límites del análisis de ingredientes y sellos MINSAL',
        'El análisis de ingredientes y los sellos nutricionales son estrictamente informativos. Se calculan localmente mediante reglas deterministas en tu dispositivo —incorporando umbrales orientativos basados en la Ley N.º 20.606 de Chile (que exime alimentos naturales sin adición de azúcares, sodio ni grasas saturadas)— y, solo cuando existe un servicio remoto configurado, mediante análisis asistido en la nube. Las bases públicas pueden presentar omisiones o datos desactualizados y los fabricantes pueden reformular productos sin previo aviso.'
      )}

      {renderSection(
        '3. Alergias graves, enfermedad celíaca y condiciones médicas',
        'Si tienes alergias alimentarias o cutáneas graves, enfermedad celíaca, intolerancias severas, diabetes, hipertensión, embarazo o cualquier condición médica o tratamiento farmacológico, no te bases únicamente en la aplicación: verifica siempre la lista oficial de ingredientes, sellos y advertencias de trazas impresa en el envase físico antes de consumir o aplicar el producto, debido a posibles reformulaciones del fabricante. Para medicamentos en Chile, revisa siempre el folleto oficial autorizado por el ISP y consulta a un profesional de la salud.'
      )}

      <View style={styles.linkCard}>
        <View style={styles.linkCardInfo}>
          <Text style={styles.linkCardTitle}>Verificación corporativa</Text>
          <Text style={styles.linkCardSubtitle}>
            Información oficial de Errejota SpA (Valdivia, Chile)
          </Text>
        </View>
        <TouchableOpacity
          style={styles.linkButton}
          onPress={() => openExternalUrl('https://errejota.tech/company-verification')}
          activeOpacity={0.8}
        >
          <Feather name="external-link" size={16} color={colors.white} />
          <Text style={styles.linkButtonText}>Ver</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.tabsWrapper}>
        <View style={styles.segmentedBar}>
          {DOC_TABS.map((tab) => {
            const isActive = activeDoc === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                onPress={() => handleTabChange(tab.key)}
                activeOpacity={0.8}
              >
                <Feather
                  name={tab.icon}
                  size={14}
                  color={isActive ? colors.primaryDark : colors.text.secondary}
                />
                <Text
                  style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeDoc === 'privacy' && renderPrivacy()}
        {activeDoc === 'terms' && renderTerms()}
        {activeDoc === 'disclaimer' && renderDisclaimer()}

        <Text style={styles.footerCaption}>
          SaludAppble © 2026 Errejota SpA · Valdivia, Chile
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabsWrapper: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: radii.sm,
    gap: 5,
  },
  tabButtonActive: {
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  tabLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 13,
  },
  tabLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  docIconBadge: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  docHeaderText: {
    flex: 1,
  },
  docTitle: {
    ...typography.h2,
    color: colors.text.primary,
  },
  docMeta: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  warningCallout: {
    backgroundColor: colors.status.warningBg,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: spacing.md,
  },
  warningCalloutTitle: {
    ...typography.bodyBold,
    color: '#92400E',
    marginBottom: 6,
  },
  warningCalloutBody: {
    ...typography.caption,
    color: '#78350F',
    lineHeight: 20,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    marginBottom: 6,
    fontSize: 15,
  },
  sectionBody: {
    ...typography.body,
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 22,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
    ...shadows.sm,
  },
  linkCardInfo: {
    flex: 1,
  },
  linkCardTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
  },
  linkCardSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
    gap: 6,
  },
  linkButtonText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
  },
  footerCaption: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});

export default LegalScreen;
