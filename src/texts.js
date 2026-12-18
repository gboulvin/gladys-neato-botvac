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
  charging: { en: 'Charging', fr: 'En charge', de: 'Lädt', es: 'Cargando' },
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
  stopped: {
    en: 'Cleaning stopped.',
    fr: 'Nettoyage arrêté.',
    de: 'Reinigung gestoppt.',
    es: 'Limpieza detenida.',
  },
  locating: {
    en: 'The robot makes itself heard.',
    fr: 'Le robot se signale.',
    de: 'Der Roboter macht sich bemerkbar.',
    es: 'El robot emite un aviso.',
  },
  saved: {
    en: 'Saved.',
    fr: 'Enregistré.',
    de: 'Gespeichert.',
    es: 'Guardado.',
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

// --- Widgets -------------------------------------------------------------------

const t = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGET_TEXT = {
  battery: t('Battery', 'Batterie', 'Akku', 'Batería'),
  state: t('State', 'État', 'Status', 'Estado'),
  settings: t('Settings', 'Réglages', 'Einstellungen', 'Ajustes'),
  lastCleaning: t('Last cleaning', 'Dernier nettoyage', 'Letzte Reinigung', 'Última limpieza'),
  alert: t('Alert', 'Alerte', 'Hinweis', 'Alerta'),
  map: t(
    'Map of the last cleaning',
    'Carte du dernier nettoyage',
    'Karte der letzten Reinigung',
    'Mapa de la última limpieza',
  ),
  start: t('Start', 'Démarrer', 'Starten', 'Iniciar'),
  resume: t('Resume', 'Reprendre', 'Fortsetzen', 'Reanudar'),
  clean: t('Clean…', 'Nettoyer…', 'Reinigen…', 'Limpiar…'),
  pause: t('Pause', 'Pause', 'Pause', 'Pausa'),
  stop: t('Stop', 'Stop', 'Stopp', 'Detener'),
  dock: t('Dock', 'Base', 'Station', 'Base'),
  locate: t('Locate', 'Localiser', 'Orten', 'Localizar'),
  category: t('Area', 'Zone', 'Bereich', 'Zona'),
  mode: t('Power', 'Puissance', 'Leistung', 'Potencia'),
  navigation: t('Navigation', 'Navigation', 'Navigation', 'Navegación'),
  // Maintenance
  estimated: t(
    'Estimates since the last maintenance reported',
    'Estimations depuis le dernier entretien signalé',
    'Schätzungen seit der letzten gemeldeten Wartung',
    'Estimaciones desde el último mantenimiento indicado',
  ),
  model: t('Model', 'Modèle', 'Modell', 'Modelo'),
  firmware: t('Firmware', 'Firmware', 'Firmware', 'Firmware'),
  cycles: t('Battery cycles', 'Cycles de batterie', 'Akkuzyklen', 'Ciclos de batería'),
  manufactured: t('Manufactured', 'Fabrication', 'Hergestellt', 'Fabricación'),
  soundsOn: t('Sounds: on', 'Sons : activés', 'Töne: an', 'Sonidos: sí'),
  soundsOff: t('Sounds: off', 'Sons : coupés', 'Töne: aus', 'Sonidos: no'),
  intervals: t('Intervals…', 'Intervalles…', 'Intervalle…', 'Intervalos…'),
  done: t('Maintenance done…', 'Entretien fait…', 'Wartung erledigt…', 'Mantenimiento hecho…'),
  part: t('Part', 'Élément', 'Teil', 'Elemento'),
  refresh: t('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
  // History
  history: t('Cleanings', 'Nettoyages', 'Reinigungen', 'Limpiezas'),
  noHistory: t(
    'No cleaning recorded by Vacuula yet.',
    'Aucun nettoyage enregistré par Vacuula pour l’instant.',
    'Noch keine Reinigung von Vacuula aufgezeichnet.',
    'Vacuula aún no ha registrado ninguna limpieza.',
  ),
  gen4Only: t(
    'Available for the Botvac D3 to D7 only: see the Vacuula web page for the D8 to D10.',
    'Disponible pour les Botvac D3 à D7 seulement : voyez la page web de Vacuula pour les D8 à D10.',
    'Nur für Botvac D3 bis D7 verfügbar: Für D8 bis D10 siehe die Vacuula-Weboberfläche.',
    'Disponible solo para los Botvac D3 a D7: para los D8 a D10, consulta la página web de Vacuula.',
  ),
  unavailable: t(
    'The robot did not answer: it may be offline.',
    'Le robot n’a pas répondu : il est peut-être hors ligne.',
    'Der Roboter hat nicht geantwortet: Er ist vielleicht offline.',
    'El robot no ha respondido: puede que esté desconectado.',
  ),
  noRobot: t(
    'Choose a robot in the widget settings.',
    'Choisissez un robot dans les réglages du widget.',
    'Wählen Sie einen Roboter in den Widget-Einstellungen.',
    'Elige un robot en los ajustes del widget.',
  ),
  needsNewerGladys: t(
    'This form needs a newer Gladys: update it.',
    'Ce formulaire demande un Gladys plus récent : mettez-le à jour.',
    'Dieses Formular braucht ein neueres Gladys: Bitte aktualisieren.',
    'Este formulario necesita un Gladys más reciente: actualízalo.',
  ),
};

export const CHOICE_TEXT = {
  category: {
    house: t('Whole house', 'Toute la maison', 'Ganzes Haus', 'Toda la casa'),
    spot: t('Spot', 'Ciblé', 'Punkt', 'Puntual'),
  },
  mode: {
    eco: t('Eco', 'Éco', 'Eco', 'Eco'),
    turbo: t('Normal', 'Normal', 'Normal', 'Normal'),
  },
  navigation: {
    normal: t('Normal', 'Normale', 'Normal', 'Normal'),
    extra_care: t('Extra care', 'Attentionnée', 'Extra sorgfältig', 'Cuidadosa'),
    deep: t('Deep', 'Profonde', 'Gründlich', 'Profunda'),
  },
  // The D8 to D10 call their careful navigation "gentle", and have no deep one.
  gen4Navigation: {
    normal: t('Normal', 'Normale', 'Normal', 'Normal'),
    extra_care: t('Gentle', 'Douce', 'Sanft', 'Suave'),
  },
};

export const PART_TEXT = {
  bin: t('Dust bin', 'Bac à poussière', 'Staubbehälter', 'Depósito'),
  filter: t('Filter', 'Filtre', 'Filter', 'Filtro'),
  brush: t('Brush', 'Brosse', 'Bürste', 'Cepillo'),
};

export const RUN_STATUS_TEXT = {
  done: t('Done', 'Terminé', 'Fertig', 'Terminada'),
  error: t('Error', 'Erreur', 'Fehler', 'Error'),
  canceled: t('Stopped', 'Arrêté', 'Gestoppt', 'Detenida'),
  in_progress: t('In progress', 'En cours', 'Läuft', 'En curso'),
};

export const QUICK_TEXT = {
  house_eco: t('House · eco', 'Maison · éco', 'Haus · Eco', 'Casa · eco'),
  house_turbo: t('House', 'Maison', 'Haus', 'Casa'),
  house_extra_care: t(
    'House · careful',
    'Maison · attentionné',
    'Haus · sorgfältig',
    'Casa · cuidadosa',
  ),
  house_deep: t('House · deep', 'Maison · profond', 'Haus · gründlich', 'Casa · profunda'),
  spot_eco: t('Spot · eco', 'Ciblé · éco', 'Punkt · Eco', 'Puntual · eco'),
  spot_turbo: t('Spot', 'Ciblé', 'Punkt', 'Puntual'),
};

/** "18 min · 18.8 m² · 14 %" in the language of the dashboard. */
export function formatRunSummary(run, language) {
  const parts = [];
  if (run.durationSeconds !== null) {
    parts.push(formatDuration(run.durationSeconds));
  }
  if (run.area !== null) {
    parts.push(`${formatNumber(run.area, language)} m²`);
  }
  const used =
    run.batteryUsed ??
    (run.chargeStart !== null && run.chargeEnd !== null ? run.chargeStart - run.chargeEnd : null);
  if (used !== null) {
    parts.push(`${used} %`);
  }
  return parts.join(' · ');
}

export function formatDuration(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

export function formatNumber(value, language) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
}

const UNIT = {
  minutes: t('min', 'min', 'Min.', 'min'),
  days: t('d', 'j', 'T', 'd'),
  months: t('mo', 'mois', 'Mon.', 'meses'),
};

/** A maintenance interval or what is left of it, in readable units. */
export function formatMinutes(minutes, language) {
  if (minutes < 24 * 60) {
    return `${Math.round(minutes)} ${UNIT.minutes[language]}`;
  }
  const days = minutes / (24 * 60);
  if (days < 60) {
    return `${Math.round(days)} ${UNIT.days[language]}`;
  }
  return `${formatNumber(days / 30, language)} ${UNIT.months[language]}`;
}

export const LEFT_TEXT = t('left of', 'restant sur', 'übrig von', 'restante de');

export const RUN_DETAIL_TEXT = {
  battery: t('Battery', 'Batterie', 'Akku', 'Batería'),
  paused: t('Paused', 'En pause', 'Pausiert', 'En pausa'),
  inError: t('in error', 'en erreur', 'im Fehler', 'en error'),
  charging: t('charging', 'en charge', 'beim Laden', 'cargando'),
  pickedUp: t('Picked up', 'Soulevé', 'Angehoben', 'Levantado'),
  from: t('Started from', 'Lancé depuis', 'Gestartet über', 'Iniciada desde'),
  error: t('Error', 'Erreur', 'Fehler', 'Error'),
};

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Build a multi-language text from `(language) => string`. */
export function perLanguage(build) {
  return Object.fromEntries(LANGUAGES.map((language) => [language, build(language)]));
}

/** "Ciblé 2 × 1,5 m": a spot and its size (length × width, centimetres in). */
export function spotLabel(lengthCm, widthCm, language) {
  const metres = (cm) => formatNumber(cm / 100, language);
  const spot = CHOICE_TEXT.category.spot[language] ?? CHOICE_TEXT.category.spot.en;
  return `${spot} ${metres(lengthCm)} × ${metres(widthCm)} m`;
}
