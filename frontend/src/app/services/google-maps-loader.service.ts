import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import {
  GoogleMapsNamespace,
  WindowWithGoogleMaps
} from '../models/google-maps.types';

@Injectable({
  providedIn: 'root'
})
export class GoogleMapsLoaderService {
  private loadPromise: Promise<GoogleMapsNamespace> | null = null;

  load(): Promise<GoogleMapsNamespace> {
    const win = window as WindowWithGoogleMaps;

    if (win.google?.maps?.importLibrary) {
      return Promise.resolve(win.google.maps);
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    const apiKey = environment.googleMapsApiKey?.trim();
    if (!apiKey || apiKey === 'TU_API_KEY_DE_GOOGLE_MAPS') {
      return Promise.reject(
        new Error('La clave de Google Maps no está configurada.')
      );
    }

    this.loadPromise = new Promise<GoogleMapsNamespace>((resolve, reject) => {
      win.__uaaventonGoogleMapsInit = () => {
        delete win.__uaaventonGoogleMapsInit;
        if (win.google?.maps?.importLibrary) {
          resolve(win.google.maps);
        } else {
          this.loadPromise = null;
          reject(new Error('No se pudo inicializar Google Maps.'));
        }
      };

      const script = document.createElement('script');
      script.src =
        `https://maps.googleapis.com/maps/api/js` +
        `?key=${encodeURIComponent(apiKey)}` +
        `&loading=async&language=es&region=MX` +
        `&callback=__uaaventonGoogleMapsInit`;
      script.async = true;
      script.defer = true;

      script.onerror = () => {
        delete win.__uaaventonGoogleMapsInit;
        this.loadPromise = null;
        reject(new Error('Error al cargar el script de Google Maps.'));
      };

      document.head.appendChild(script);
    });

    return this.loadPromise;
  }
}