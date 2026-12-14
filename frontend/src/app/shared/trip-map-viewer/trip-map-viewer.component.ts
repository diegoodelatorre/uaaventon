import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { GoogleMapsLoaderService } from '../../services/google-maps-loader.service';
import {
  GoogleMapsAdvancedMarker,
  GoogleMapsMap,
  LatLngLiteral
} from '../../models/google-maps.types';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-trip-map-viewer',
  standalone: true,
  imports: [],
  templateUrl: './trip-map-viewer.component.html',
  styleUrl: './trip-map-viewer.component.css'
})
export class TripMapViewerComponent
  implements AfterViewInit, OnChanges, OnDestroy
{
  private readonly mapsLoader = inject(GoogleMapsLoaderService);

  @Input({ required: true }) lat!: number;
  @Input({ required: true }) lng!: number;
  @Input() destinationLabel = 'Destino del viaje';

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  isLoadingMap = true;
  mapError = '';

  private map: GoogleMapsMap | null = null;
  private marker: GoogleMapsAdvancedMarker | null = null;

  get externalMapsUrl(): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${this.lat},${this.lng}`
    )}`;
  }

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['lat'] || changes['lng']) && this.map && this.marker) {
      const coords: LatLngLiteral = { lat: this.lat, lng: this.lng };
      this.marker.position = coords;
      this.map.panTo(coords);
    }
  }

  ngOnDestroy(): void {
    if (this.marker) {
      this.marker.map = null;
    }
  }

  private async initMap(): Promise<void> {
    if (!this.mapContainer) return;

    const coords: LatLngLiteral = { lat: this.lat, lng: this.lng };

    try {
      const maps = await this.mapsLoader.load();
      const [mapsLib, markerLib] = await Promise.all([
        maps.importLibrary('maps'),
        maps.importLibrary('marker')
      ]);

      this.map = new mapsLib.Map(this.mapContainer.nativeElement, {
        center: coords,
        zoom: 15,
        mapId: environment.googleMapsMapId,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true
      });

      this.marker = new markerLib.AdvancedMarkerElement({
        position: coords,
        map: this.map,
        gmpDraggable: false,
        title: this.destinationLabel
      });

      this.isLoadingMap = false;
    } catch {
      this.isLoadingMap = false;
      this.mapError =
        'Vista previa de mapa no disponible. Usa el botón para abrir la ubicación en Google Maps.';
    }
  }
}