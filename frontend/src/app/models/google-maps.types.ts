export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface LatLngBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface DestinationSelection {
  address: string;
  lat: number;
  lng: number;
}

export interface GoogleMapsLatLng {
  lat(): number;
  lng(): number;
}

export interface GoogleMapsEventListener {
  remove(): void;
}

export interface GoogleMapsMouseEvent {
  latLng: GoogleMapsLatLng | null;
}

export interface GoogleMapsMap {
  setCenter(latLng: LatLngLiteral): void;
  setZoom(zoom: number): void;
  panTo(latLng: LatLngLiteral): void;
  addListener(
    eventName: 'click',
    handler: (event: GoogleMapsMouseEvent) => void
  ): GoogleMapsEventListener;
}

export interface GoogleMapsAdvancedMarker {
  position: LatLngLiteral | GoogleMapsLatLng | null;
  map: GoogleMapsMap | null;
  gmpDraggable: boolean;
  title: string;
  addListener(
    eventName: 'dragend',
    handler: (event: GoogleMapsMouseEvent) => void
  ): GoogleMapsEventListener;
}

export interface GoogleMapsPlace {
  displayName?: string | null;
  formattedAddress?: string | null;
  location?: GoogleMapsLatLng | null;
  fetchFields(options: { fields: string[] }): Promise<{ place: GoogleMapsPlace }>;
}

export interface GoogleMapsPlacePrediction {
  placeId: string;
  text?: { text: string };
  mainText?: { text: string };
  secondaryText?: { text: string };
  toPlace(): GoogleMapsPlace;
}

export interface GoogleMapsAutocompleteSuggestion {
  placePrediction?: GoogleMapsPlacePrediction;
}

export interface GoogleMapsGeocoderResult {
  formatted_address: string;
  geometry: {
    location: GoogleMapsLatLng;
  };
}

export interface GoogleMapsGeocoder {
  geocode(
    request: { location?: LatLngLiteral; address?: string; region?: string },
    callback: (
      results: GoogleMapsGeocoderResult[] | null,
      status: string
    ) => void
  ): void;
}

export interface GoogleMapsLibrary {
  Map: new (
    mapDiv: HTMLElement,
    opts: {
      center: LatLngLiteral;
      zoom: number;
      mapId?: string;
      streetViewControl?: boolean;
      mapTypeControl?: boolean;
      fullscreenControl?: boolean;
    }
  ) => GoogleMapsMap;
}

export interface GoogleMarkerLibrary {
  AdvancedMarkerElement: new (opts: {
    position: LatLngLiteral;
    map: GoogleMapsMap;
    gmpDraggable?: boolean;
    title?: string;
  }) => GoogleMapsAdvancedMarker;
}

export interface GooglePlacesLibrary {
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions(request: {
      input: string;
      includedRegionCodes?: string[];
      locationBias?: LatLngBoundsLiteral;
      sessionToken?: object;
    }): Promise<{ suggestions: GoogleMapsAutocompleteSuggestion[] }>;
  };
}

export interface GoogleGeocodingLibrary {
  Geocoder: new () => GoogleMapsGeocoder;
}

export interface GoogleMapsNamespace {
  importLibrary(library: 'maps'): Promise<GoogleMapsLibrary>;
  importLibrary(library: 'marker'): Promise<GoogleMarkerLibrary>;
  importLibrary(library: 'places'): Promise<GooglePlacesLibrary>;
  importLibrary(library: 'geocoding'): Promise<GoogleGeocodingLibrary>;
}

export interface WindowWithGoogleMaps extends Window {
  google?: {
    maps?: GoogleMapsNamespace;
  };
  __uaaventonGoogleMapsInit?: () => void;
}