import styles from '../CompetitorsMap.module.scss';
import { CompetitorsMapProps } from '@common/CompetitorsMap/CompetitorsMap';
import { hasCompetitorCoordinates } from '@common/CompetitorsMap/CompetitorsMap.mapper';
import { CompetitorsMapSlice } from '@common/CompetitorsMap/CompetitorsMap.slice';
import { CompetitorsMapMarker } from '@common/CompetitorsMap/CompetitorsMapGoogleMap/CompetitorsMapMarker/CompetitorsMapMarker';
import { CompetitorsMapRadius } from '@common/CompetitorsMap/CompetitorsMapGoogleMap/CompetitorsMapRadius/CompetitorsMapRadius';
import { useCompetitorsMapDispatch, useCompetitorsMapState } from '@common/CompetitorsMap/use-competitors-map-state';
import { APIKEYS } from '@config/apiKeys';
import { useGoogleMapApiLoader } from '@custom-hooks/use-google-map-api-loader';
import { GoogleMaps, panToOffset } from '@vanguard/GoogleMaps';
import { Render } from '@vanguard/Render/Render';
import { useVanguardEnvironment } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React, { useCallback, useEffect, useState } from 'react';

/** Breathing room between the pins and the map's edges / the sidebar's edge. */
const COMPETITORS_MAP_PIN_PADDING = 48;
export const CompetitorsMapGoogleMap = (props: CompetitorsMapProps) => {
  const { showTargetRegionOverlay = false, isEmailRender = false, imageReadiness: readiness } = props;
  const { googleMaps } = useVanguardEnvironment();
  const [emailMapReady, setEmailMapReady] = useState(false);

  const { competitors, clickedCompetitorIndex } = useCompetitorsMapState();
  const dispatch = useCompetitorsMapDispatch();

  /**
   * Google Maps API Loading
   */
  const googleMapApi = useGoogleMapApiLoader(
    ['places'],
    googleMaps?.apiKey ?? APIKEYS.googleMapsApiKey,
    googleMaps?.languageCode,
  );
  const [map, setMap] = useState<google.maps.Map>();
  const handleOnLoad = useCallback((map: google.maps.Map) => {
    setMap(map);
  }, []);

  useEffect(() => {
    if (isEmailRender && googleMapApi.loadError) readiness?.fail('MAP_SDK_LOAD_FAILED');
  }, [googleMapApi.loadError, isEmailRender, readiness]);

  useEffect(() => {
    if (!isEmailRender || !map || !googleMapApi.isLoaded || !competitors.length) return;
    setEmailMapReady(false);
    const bounds = new google.maps.LatLngBounds();
    competitors.filter(hasCompetitorCoordinates).forEach((item) => bounds.extend({ lat: item.lat, lng: item.lng }));
    if (bounds.isEmpty()) {
      readiness?.fail('MAP_COORDINATES_MISSING');
      return;
    }
    let tilesLoaded = false;
    let idle = false;
    const boundsListener = map.addListener('bounds_changed', () => {
      tilesLoaded = false;
      idle = false;
      setEmailMapReady(false);
    });
    const tilesListener = map.addListener('tilesloaded', () => {
      tilesLoaded = true;
      if (idle) setEmailMapReady(true);
    });
    const idleListener = map.addListener('idle', () => {
      idle = true;
      if (tilesLoaded) setEmailMapReady(true);
    });
    // Keep the normal sidebar/map layout; scrolling content may be clipped in email.
    map.fitBounds(bounds);
    return () => {
      boundsListener.remove();
      tilesListener.remove();
      idleListener.remove();
    };
  }, [isEmailRender, map, googleMapApi.isLoaded, competitors, readiness]);

  useEffect(() => {
    if (!map || isEmailRender) return;
    const deselectMarker = () => {
      dispatch(CompetitorsMapSlice.setClickedCompetitor({ index: -1 }));
      dispatch(CompetitorsMapSlice.setHoveredCompetitor({ index: -1, hovered: false }));
    };
    const clickListener = map.addListener('click', deselectMarker);
    const dragListener = map.addListener('dragstart', deselectMarker);
    return () => {
      clickListener.remove();
      dragListener.remove();
    };
  }, [map, dispatch, isEmailRender]);

  /**
   * Pin Initial Centering
   */
  const [mapCentered, setMapCentered] = useState(false);
  useEffect(() => {
    if (!isEmailRender && !mapCentered && map && competitors.length > 0) {
      setTimeout(() => {
        centerMapOnCompetitors();
      }, 0);
      setTimeout(() => {
        centerMapOnCompetitors();
      }, 1000);
    }
  }, [map, competitors, isEmailRender]);

  /** How many pixels of the map's left side the sidebar covers (0 when it is not over the map, e.g. stacked below). */
  const sidebarCoveredWidthPx = (): number => {
    const mapDiv = map?.getDiv();
    if (!mapDiv) return 0;
    // the sidebar is a sibling subtree of the map's wrapper — walk up to the nearest ancestor that holds it
    let container: HTMLElement | null = mapDiv;
    while (container && !container.querySelector('[data-competitors-map-sidebar]')) container = container.parentElement;
    const sidebar = container?.querySelector('[data-competitors-map-sidebar]');
    if (!(sidebar instanceof HTMLElement)) return 0;
    const sidebarRect = sidebar.getBoundingClientRect();
    const mapRect = mapDiv.getBoundingClientRect();
    if (sidebarRect.top >= mapRect.bottom || sidebarRect.bottom <= mapRect.top) return 0;
    const coveredWidth = sidebarRect.right - mapRect.left;
    return Number.isFinite(coveredWidth) ? Math.max(0, Math.round(coveredWidth)) : 0;
  };

  const centerMapOnCompetitors = () => {
    if (window.google && map) {
      const bounds = new google.maps.LatLngBounds();
      for (const item of competitors) {
        if (hasCompetitorCoordinates(item)) {
          bounds.extend({ lat: item.lat, lng: item.lng });
        }
      }

      if (bounds.isEmpty()) return;
      setMapCentered(true);

      // A floating sidebar covers the map's left part: the pins are fitted into the part it leaves visible.
      map.fitBounds(bounds, {
        top: COMPETITORS_MAP_PIN_PADDING,
        right: COMPETITORS_MAP_PIN_PADDING,
        bottom: COMPETITORS_MAP_PIN_PADDING,
        left: sidebarCoveredWidthPx() + COMPETITORS_MAP_PIN_PADDING,
      });
    } else {
      console.error('Google Maps API not loaded | centerMapOnCompetitors');
    }
  };

  /**
   * Pin Centering onCLICK
   */
  useEffect(() => {
    const clickedCompetitor = competitors[clickedCompetitorIndex];
    if (clickedCompetitor && hasCompetitorCoordinates(clickedCompetitor)) {
      if (window.google && map) {
        // centre the pin in the part of the map the sidebar leaves visible
        panToOffset(clickedCompetitor.lat, clickedCompetitor.lng, map, {
          x: -Math.round(sidebarCoveredWidthPx() / 2),
          y: 0,
        });
      } else {
        console.error('Google Maps API not loaded | Pin Centering onCLICK');
      }
    }
  }, [clickedCompetitorIndex]);

  /**
   * Return view
   */
  const mapElement = (
    <GoogleMaps
      apiKey={googleMaps?.apiKey ?? APIKEYS.googleMapsApiKey}
      testId={'CompetitorsMap-GoogleMaps-testid'}
      theme={'coloured'}
      isJsApiLoaded={googleMapApi.isLoaded}
      languageCode={googleMaps?.languageCode}
      onLoad={handleOnLoad}
      zoom={10}
      options={{
        ...(isEmailRender
          ? {
              disableDefaultUI: true,
              zoomControl: false,
              fullscreenControl: false,
              mapTypeControl: false,
              keyboardShortcuts: false,
              gestureHandling: 'none',
              clickableIcons: false,
            }
          : {}),
        streetViewControl: false,
        mapTypeControlOptions: {
          mapTypeIds: [],
        },
      }}
      mapId={googleMaps?.mapId ?? 'DEMO_MAP_ID'}
    >
      {competitors.map((item, index) =>
        hasCompetitorCoordinates(item) ? (
          <CompetitorsMapMarker isJsApiLoaded={googleMapApi.isLoaded} key={index} index={index} competitor={item} />
        ) : null,
      )}

      <Render if={showTargetRegionOverlay}>
        <CompetitorsMapRadius />
      </Render>
    </GoogleMaps>
  );

  return isEmailRender ? (
    <div className={styles.emailGoogleMap} aria-busy={!emailMapReady}>
      {mapElement}
    </div>
  ) : (
    mapElement
  );
};
