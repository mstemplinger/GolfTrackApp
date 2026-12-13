import type { PlayLang } from "./play";

/**
 * Texte rund um die Standorte der Platzhinweise – Karte und Route auf der
 * QR-Seite, im Steckbrief und in der Zählkarte im Browser. Dieselben sieben
 * Sprachen wie der Spielbereich (`play.ts`); die übrigen Seiten nutzen „de".
 */
export interface HintMapCopy {
  route: string;
  routeTitle: (text: string) => string;
  showMap: string;
  hideMap: string;
  consent: string;
  load: string;
  failed: string;
  locate: string;
  street: string;
  satellite: string;
}

export const HINT_MAP_COPY: Record<PlayLang, HintMapCopy> = {
  de: {
    route: "Route",
    routeTitle: (text) => `Route zu „${text}“ in der Karten-App`,
    showMap: "Auf der Karte zeigen",
    hideMap: "Karte ausblenden",
    consent:
      "Die Karte kommt von OpenStreetMap, das Luftbild von Esri. Erst mit dem Klick wird sie geladen – dabei erfahren diese Dienste Ihre IP-Adresse.",
    load: "Karte laden",
    failed: "Die Karte ließ sich nicht laden.",
    locate: "Ihr Standort",
    street: "Karte",
    satellite: "Luftbild",
  },
  en: {
    route: "Directions",
    routeTitle: (text) => `Directions to “${text}” in your maps app`,
    showMap: "Show on map",
    hideMap: "Hide map",
    consent:
      "The map comes from OpenStreetMap, the aerial view from Esri. It only loads after you click – these services then see your IP address.",
    load: "Load map",
    failed: "The map could not be loaded.",
    locate: "Your location",
    street: "Map",
    satellite: "Aerial",
  },
  fr: {
    route: "Itinéraire",
    routeTitle: (text) => `Itinéraire vers « ${text} » dans l’app Plans`,
    showMap: "Voir sur la carte",
    hideMap: "Masquer la carte",
    consent:
      "La carte provient d’OpenStreetMap, la vue aérienne d’Esri. Elle ne se charge qu’après ton clic – ces services voient alors ton adresse IP.",
    load: "Charger la carte",
    failed: "Impossible de charger la carte.",
    locate: "Ma position",
    street: "Carte",
    satellite: "Vue aérienne",
  },
  it: {
    route: "Percorso",
    routeTitle: (text) => `Percorso verso «${text}» nell’app Mappe`,
    showMap: "Mostra sulla mappa",
    hideMap: "Nascondi mappa",
    consent:
      "La mappa è di OpenStreetMap, la vista aerea di Esri. Si carica solo dopo il tuo clic – questi servizi vedono allora il tuo indirizzo IP.",
    load: "Carica mappa",
    failed: "Impossibile caricare la mappa.",
    locate: "La mia posizione",
    street: "Mappa",
    satellite: "Vista aerea",
  },
  es: {
    route: "Cómo llegar",
    routeTitle: (text) => `Cómo llegar a «${text}» en la app de mapas`,
    showMap: "Ver en el mapa",
    hideMap: "Ocultar mapa",
    consent:
      "El mapa es de OpenStreetMap, la vista aérea de Esri. Solo se carga tras tu clic: entonces estos servicios ven tu dirección IP.",
    load: "Cargar mapa",
    failed: "No se pudo cargar el mapa.",
    locate: "Mi ubicación",
    street: "Mapa",
    satellite: "Vista aérea",
  },
  pl: {
    route: "Trasa",
    routeTitle: (text) => `Trasa do „${text}” w aplikacji map`,
    showMap: "Pokaż na mapie",
    hideMap: "Ukryj mapę",
    consent:
      "Mapa pochodzi z OpenStreetMap, zdjęcie lotnicze z Esri. Ładuje się dopiero po kliknięciu – wtedy te serwisy widzą twój adres IP.",
    load: "Wczytaj mapę",
    failed: "Nie udało się wczytać mapy.",
    locate: "Moja pozycja",
    street: "Mapa",
    satellite: "Zdjęcie lotnicze",
  },
  cs: {
    route: "Trasa",
    routeTitle: (text) => `Trasa k „${text}“ v mapové aplikaci`,
    showMap: "Zobrazit na mapě",
    hideMap: "Skrýt mapu",
    consent:
      "Mapa pochází z OpenStreetMap, letecký snímek od Esri. Načte se až po kliknutí – tyto služby pak uvidí tvou IP adresu.",
    load: "Načíst mapu",
    failed: "Mapu se nepodařilo načíst.",
    locate: "Moje poloha",
    street: "Mapa",
    satellite: "Letecký snímek",
  },
};

export function hintMapCopy(lang: string | undefined): HintMapCopy {
  return HINT_MAP_COPY[(lang ?? "de") as PlayLang] ?? HINT_MAP_COPY.de;
}
