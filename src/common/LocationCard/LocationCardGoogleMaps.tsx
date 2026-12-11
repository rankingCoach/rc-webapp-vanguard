import { APIKEYS } from '@config/apiKeys';
import { useGoogleMapApiLoader } from '@custom-hooks/use-google-map-api-loader';
import {
  defaultGoogleMarker,
  GoogleMaps,
  GoogleMapsAdvancedMarker,
  GoogleMapsAdvancedMarkerContent,
} from '@vanguard/GoogleMaps';
import { Render } from '@vanguard/Render/Render';
import { useVanguardEnvironment } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React, { useEffect, useState } from 'react';

/** rc-webapp's `APIKEYS.googleMapsMapId`; Vanguard's `config/apiKeys` has no map id yet (G3). */
const LOCATION_CARD_GOOGLE_MAPS_MAP_ID = 'DEMO_MAP_ID';

export interface LocationCardGoogleMapsProps {
  lat: string;
  lng: string;
}
export const LocationCardGoogleMaps = (props: LocationCardGoogleMapsProps) => {
  const { lat, lng } = props;

  const imgSvg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(defaultGoogleMarker())}`;

  const { googleMaps } = useVanguardEnvironment();
  const apiKey = googleMaps?.apiKey ?? APIKEYS.googleMapsApiKey;
  const languageCode = googleMaps?.languageCode;
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [isGoogleMapVisible, setIsGoogleMapVisible] = useState(false);

  const jsApiLoaderResponse = useGoogleMapApiLoader(['places'], apiKey, languageCode);
  const handleOnLoad = React.useCallback(function callback(map: google.maps.Map) {
    setMap(map);
  }, []);

  const onUnmount = React.useCallback(function callback() {
    setMap(null);
  }, []);
  const latParsed = parseFloat(lat + '');
  const lngParsed = parseFloat(lng + '');
  const geocodeItem = {
    lat: isNaN(latParsed) ? 0 : latParsed,
    lng: isNaN(lngParsed) ? 0 : lngParsed,
  };
  const hasValidPosition = !isNaN(latParsed) && !isNaN(lngParsed);

  useEffect(() => {
    if (!jsApiLoaderResponse.isLoaded) {
      return;
    }
    if (window.google) {
      const bounds = new google.maps.LatLngBounds();

      const extra = 0.001;
      const latParsed = parseFloat(lat + '') ?? undefined;
      const lngParsed = parseFloat(lng + '') ?? undefined;
      bounds.extend({
        lat: latParsed + extra,
        lng: lngParsed + extra,
      });
      bounds.extend({
        lat: latParsed - extra,
        lng: lngParsed - extra,
      });

      if (map) {
        map.fitBounds(bounds);
      }
    }
  }, [map, jsApiLoaderResponse.isLoaded]);

  useEffect(() => {
    if (jsApiLoaderResponse.isLoaded) {
      setIsGoogleMapVisible(true);
    }
  }, [jsApiLoaderResponse.isLoaded]);

  return (
    <Render if={isGoogleMapVisible}>
      <GoogleMaps
        apiKey={apiKey}
        mapId={LOCATION_CARD_GOOGLE_MAPS_MAP_ID}
        isJsApiLoaded={jsApiLoaderResponse.isLoaded}
        languageCode={languageCode}
        zoom={30}
        options={{
          fullscreenControl: false,
          streetViewControl: false,
          mapTypeControlOptions: {
            mapTypeIds: [],
          },
        }}
        theme={'blackWhite'}
        onLoad={handleOnLoad}
        onUnmount={onUnmount}
      >
        {hasValidPosition && (
          <GoogleMapsAdvancedMarker
            id="location-card-marker"
            isJsApiLoaded={jsApiLoaderResponse.isLoaded}
            pos={geocodeItem}
          >
            <GoogleMapsAdvancedMarkerContent icon={imgSvg} />
          </GoogleMapsAdvancedMarker>
        )}
      </GoogleMaps>
    </Render>
  );
};
