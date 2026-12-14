import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { GoogleMapsLoaderService } from '../../services/google-maps-loader.service';
import {
  DestinationSelection,
  GoogleMapsAdvancedMarker,
  GoogleMapsEventListener,
  GoogleMapsGeocoder,
  GoogleMapsMap,
  GoogleMapsPlacePrediction,
  GoogleMarkerLibrary,
  GooglePlacesLibrary,
  LatLngBoundsLiteral,
  LatLngLiteral
} from '../../models/google-maps.types';
import { environment } from '../../../environments/environment';

const UAA_CENTER: LatLngLiteral = { lat: 21.9125, lng: -102.3156 };
const AGS_BOUNDS: LatLngBoundsLiteral = {
  north: 22.35,
  south: 21.62,
  east: -101.83,
  west: -102.87
};
const MAX_ADDRESS_LENGTH = 100;

@Component({
  selector: 'app-map-destination-picker',
  standalone: true,
  imports: [],
  templateUrl: './map-destination-picker.component.html',
  styleUrl: './map-destination-picker.component.css'
})
export class MapDestinationPickerComponent
  implements AfterViewInit, OnChanges, OnDestroy
{
  private readonly mapsLoader = inject(GoogleMapsLoaderService);
  private readonly ngZone = inject(NgZone);

  @Input() resetTrigger = 0;
  @Output() destinationSelected = new EventEmitter<DestinationSelection>();
  @Output() destinationCleared = new EventEmitter<void>();

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  isLoadingMap = true;
  mapError = '';
  isGeocoding = false;
  selectedCoords: LatLngLiteral | null = null;
  selectedLabel = '';
  suggestions: GoogleMapsPlacePrediction[] = [];
  showSuggestions = false;

  private map: GoogleMapsMap | null = null;
  private marker: GoogleMapsAdvancedMarker | null = null;
  private markerLib: GoogleMarkerLibrary | null = null;
  private placesLib: GooglePlacesLibrary | null = null;
  private geocoder: GoogleMapsGeocoder | null = null;
  private sessionToken: object | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners: GoogleMapsEventListener[] = [];

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['resetTrigger'] && !changes['resetTrigger'].firstChange) {
      this.clearSelection(false);
    }
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    for (const listener of this.listeners) {
      listener.remove();
    }
    this.listeners = [];
    if (this.marker) {
      this.marker.map = null;
    }
  }

  private async initMap(): Promise<void> {
    if (!this.mapContainer) return;

    try {
      const maps = await this.mapsLoader.load();
      const [mapsLib, markerLib, placesLib, geocodingLib] = await Promise.all([
        maps.importLibrary('maps'),
        maps.importLibrary('marker'),
        maps.importLibrary('places'),
        maps.importLibrary('geocoding')
      ]);

      this.markerLib = markerLib;
      this.placesLib = placesLib;
      this.geocoder = new geocodingLib.Geocoder();
      this.sessionToken = new placesLib.AutocompleteSessionToken();

      this.map = new mapsLib.Map(this.mapContainer.nativeElement, {
        center: UAA_CENTER,
        zoom: 13,
        mapId: environment.googleMapsMapId,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true
      });

      const clickListener = this.map.addListener('click', (event) => {
        if (!event.latLng) return;
        const coords: LatLngLiteral = {
          lat: Number(event.latLng.lat().toFixed(6)),
          lng: Number(event.latLng.lng().toFixed(6))
        };
        this.ngZone.run(() => {
          this.showSuggestions = false;
          this.placeOrMoveMarker(coords);
          this.reverseGeocode(coords);
        });
      });
      this.listeners.push(clickListener);

      this.isLoadingMap = false;
    } catch {
      this.isLoadingMap = false;
      this.mapError =
        'No se pudo cargar el mapa interactivo. Puedes escribir tu destino manualmente arriba.';
    }
  }

  onSearchInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value.trim();

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    if (query.length < 2) {
      this.suggestions = [];
      this.showSuggestions = false;
      return;
    }

    this.debounceTimer = setTimeout(() => {
      void this.fetchSuggestions(query);
    }, 250);
  }

  private async fetchSuggestions(query: string): Promise<void> {
    if (!this.placesLib) return;

    try {
      if (!this.sessionToken) {
        this.sessionToken = new this.placesLib.AutocompleteSessionToken();
      }

      const { suggestions } =
        await this.placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          includedRegionCodes: ['mx'],
          locationBias: AGS_BOUNDS,
          sessionToken: this.sessionToken
        });

      this.ngZone.run(() => {
        this.suggestions = suggestions
          .map((item) => item.placePrediction)
          .filter((p): p is GoogleMapsPlacePrediction => Boolean(p));
        this.showSuggestions = this.suggestions.length > 0;
      });
    } catch (err) {
      console.error('Error al obtener sugerencias de Places API (New):', err);
      this.ngZone.run(() => {
        this.suggestions = [];
        this.showSuggestions = false;
      });
    }
  }

  async selectSuggestion(prediction: GoogleMapsPlacePrediction): Promise<void> {
    this.showSuggestions = false;
    this.suggestions = [];
    this.isGeocoding = true;

    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location']
      });

      this.sessionToken = this.placesLib
        ? new this.placesLib.AutocompleteSessionToken()
        : null;

      if (!place.location) {
        this.isGeocoding = false;
        return;
      }

      const coords: LatLngLiteral = {
        lat: Number(place.location.lat().toFixed(6)),
        lng: Number(place.location.lng().toFixed(6))
      };

      const rawAddress =
        place.displayName &&
        place.formattedAddress &&
        !place.formattedAddress.startsWith(place.displayName)
          ? `${place.displayName}, ${place.formattedAddress}`
          : place.formattedAddress || place.displayName || prediction.text?.text || '';

      const cleanAddress = this.truncateAddress(rawAddress);

      this.ngZone.run(() => {
        this.isGeocoding = false;
        this.placeOrMoveMarker(coords);
        this.map?.panTo(coords);
        this.map?.setZoom(15);
        this.selectedCoords = coords;
        this.selectedLabel = cleanAddress;
        if (this.searchInput) {
          this.searchInput.nativeElement.value = cleanAddress;
        }
        this.destinationSelected.emit({
          address: cleanAddress,
          lat: coords.lat,
          lng: coords.lng
        });
      });
    } catch (err) {
      console.error('Error al obtener detalles del lugar:', err);
      this.ngZone.run(() => {
        this.isGeocoding = false;
      });
    }
  }

  onManualSearch(): void {
    const query = this.searchInput?.nativeElement.value.trim();
    if (!query || !this.geocoder) return;

    this.showSuggestions = false;
    this.isGeocoding = true;
    const biasedQuery = query.toLowerCase().includes('aguascalientes')
      ? query
      : `${query}, Aguascalientes, México`;

    this.geocoder.geocode({ address: biasedQuery, region: 'MX' }, (results, status) => {
      this.ngZone.run(() => {
        this.isGeocoding = false;
        if (status === 'OK' && results && results.length > 0) {
          const first = results[0];
          const coords: LatLngLiteral = {
            lat: Number(first.geometry.location.lat().toFixed(6)),
            lng: Number(first.geometry.location.lng().toFixed(6))
          };
          const cleanAddress = this.truncateAddress(first.formatted_address);

          this.placeOrMoveMarker(coords);
          this.map?.panTo(coords);
          this.map?.setZoom(15);
          this.selectedCoords = coords;
          this.selectedLabel = cleanAddress;
          this.destinationSelected.emit({
            address: cleanAddress,
            lat: coords.lat,
            lng: coords.lng
          });
        }
      });
    });
  }

  clearSelection(emitEvent = true): void {
    if (this.marker) {
      this.marker.map = null;
      this.marker = null;
    }
    this.selectedCoords = null;
    this.selectedLabel = '';
    this.suggestions = [];
    this.showSuggestions = false;
    if (this.searchInput) {
      this.searchInput.nativeElement.value = '';
    }
    this.map?.panTo(UAA_CENTER);
    this.map?.setZoom(13);

    if (emitEvent) {
      this.destinationCleared.emit();
    }
  }

  private placeOrMoveMarker(coords: LatLngLiteral): void {
    if (!this.markerLib || !this.map) return;

    if (!this.marker) {
      this.marker = new this.markerLib.AdvancedMarkerElement({
        position: coords,
        map: this.map,
        gmpDraggable: true,
        title: 'Destino del viaje'
      });

      const dragListener = this.marker.addListener('dragend', (event) => {
        if (!event.latLng) return;
        const newCoords: LatLngLiteral = {
          lat: Number(event.latLng.lat().toFixed(6)),
          lng: Number(event.latLng.lng().toFixed(6))
        };
        this.ngZone.run(() => {
          this.reverseGeocode(newCoords);
        });
      });
      this.listeners.push(dragListener);
    } else {
      this.marker.position = coords;
    }
  }

  private reverseGeocode(coords: LatLngLiteral): void {
    this.selectedCoords = coords;

    if (!this.geocoder) {
      const fallback = `${coords.lat}, ${coords.lng}`;
      this.selectedLabel = fallback;
      this.destinationSelected.emit({
        address: fallback,
        lat: coords.lat,
        lng: coords.lng
      });
      return;
    }

    this.isGeocoding = true;
    this.geocoder.geocode({ location: coords }, (results, status) => {
      this.ngZone.run(() => {
        this.isGeocoding = false;
        const rawAddress =
          status === 'OK' && results && results.length > 0
            ? results[0].formatted_address
            : `Punto seleccionado (${coords.lat}, ${coords.lng})`;

        const cleanAddress = this.truncateAddress(rawAddress);
        this.selectedLabel = cleanAddress;
        if (this.searchInput) {
          this.searchInput.nativeElement.value = cleanAddress;
        }

        this.destinationSelected.emit({
          address: cleanAddress,
          lat: coords.lat,
          lng: coords.lng
        });
      });
    });
  }

  private truncateAddress(address: string): string {
    const trimmed = address.trim();
    if (trimmed.length <= MAX_ADDRESS_LENGTH) return trimmed;
    return `${trimmed.slice(0, MAX_ADDRESS_LENGTH - 3).trim()}...`;
  }
}