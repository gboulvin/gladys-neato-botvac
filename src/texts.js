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
    en: 'Enter your Neato e-mail and password first.',
    fr: "Renseignez d'abord l'e-mail et le mot de passe Neato.",
    de: 'Geben Sie zuerst E-Mail und Passwort von Neato ein.',
    es: 'Introduce primero el correo y la contraseña de Neato.',
  },
  initFailed: {
    en: 'Could not reach the Neato cloud, check the e-mail, the password and the logs.',
    fr: "Le cloud Neato est injoignable, vérifiez l'e-mail, le mot de passe et les logs.",
    de: 'Neato-Cloud nicht erreichbar: E-Mail, Passwort und Logs prüfen.',
    es: 'No se pudo contactar con la nube de Neato: revisa el correo, la contraseña y los logs.',
  },
};

export const connectionTest = (count) => ({
  en: `Connected: ${count} robot(s) found.`,
  fr: `Connecté : ${count} robot(s) trouvé(s).`,
  de: `Verbunden: ${count} Roboter gefunden.`,
  es: `Conectado: ${count} robot(s) encontrado(s).`,
});
