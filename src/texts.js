// Texts shown to the user by the code, in the four languages of the manifest.

export const ROBOT_STATE_TEXT = {
  cleaning: { en: 'Cleaning', fr: 'Nettoyage', de: 'Reinigt', es: 'Limpiando' },
  docking: {
    en: 'Returning to dock',
    fr: 'Retour à la base',
    de: 'Fährt zur Station',
    es: 'Volviendo a la base',
  },
  paused: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
  docked: { en: 'Docked', fr: 'Sur la base', de: 'In der Station', es: 'En la base' },
  idle: { en: 'Idle', fr: 'Au repos', de: 'Bereit', es: 'En reposo' },
  error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
};

export const MESSAGE = {
  started: {
    en: 'Cleaning started.',
    fr: 'Nettoyage lancé.',
    de: 'Reinigung gestartet.',
    es: 'Limpieza iniciada.',
  },
  paused: {
    en: 'Cleaning paused.',
    fr: 'Nettoyage mis en pause.',
    de: 'Reinigung pausiert.',
    es: 'Limpieza en pausa.',
  },
  docking: {
    en: 'The robot returns to its dock.',
    fr: 'Le robot retourne à sa base.',
    de: 'Der Roboter fährt zur Ladestation.',
    es: 'El robot vuelve a su base.',
  },
  notConfigured: {
    en: 'Enter the address of your Vacuula server first.',
    fr: "Renseignez d'abord l'adresse de votre serveur Vacuula.",
    de: 'Geben Sie zuerst die Adresse Ihres Vacuula-Servers ein.',
    es: 'Introduce primero la dirección de tu servidor Vacuula.',
  },
  initFailed: {
    en: 'Could not reach the Vacuula server: check its address, that it is running, and the logs.',
    fr: "Serveur Vacuula injoignable : vérifiez son adresse, qu'il tourne bien, et les logs.",
    de: 'Vacuula-Server nicht erreichbar: Adresse, laufenden Server und Logs prüfen.',
    es: 'No se pudo contactar con el servidor Vacuula: revisa su dirección, que esté en marcha y los logs.',
  },
};

export const connectionTest = (count, connected) => ({
  en: `Connected to Vacuula: ${count} robot(s), ${connected} online.`,
  fr: `Connecté à Vacuula : ${count} robot(s), dont ${connected} en ligne.`,
  de: `Mit Vacuula verbunden: ${count} Roboter, ${connected} online.`,
  es: `Conectado a Vacuula: ${count} robot(s), ${connected} en línea.`,
});
