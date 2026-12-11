import styles from './CompetitorsMapMarker.module.scss';
import { CompetitorMapItem, CompetitorsMapSlice } from '@common/CompetitorsMap/CompetitorsMap.slice';
import { CompetitorsMapInfoBox } from '@common/CompetitorsMap/CompetitorsMapGoogleMap/CompetitorsMapMarker/CompetitorsMapInfoBox/CompetitorsMapInfoBox';
import {
  CompetitorsMapContext,
  useCompetitorsMapDispatch,
  useCompetitorsMapState,
} from '@common/CompetitorsMap/use-competitors-map-state';
import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { defaultMarkerIcon, GoogleMapsAdvancedMarker } from '@vanguard/GoogleMaps';

export interface CompetitorsMapMarkerProps {
  index: number;
  competitor: CompetitorMapItem;
  isJsApiLoaded: boolean; // you must preload Google JS API before. See: useJsApiLoader()
}

export const CompetitorsMapMarker = (props: CompetitorsMapMarkerProps) => {
  const dispatch = useCompetitorsMapDispatch();
  const mapContext = useContext(CompetitorsMapContext);
  const overlay = mapContext?.overlay;
  const isEmailRender = mapContext?.isEmailRender ?? false;
  const markerRef = useRef<HTMLDivElement>(null);
  const infoBoxRef = useRef<HTMLDivElement>(null);

  const { competitor, index, isJsApiLoaded } = props;
  const { isOwnLocation, position, id, lng, lat, rating, companyName, reviewsCount } = competitor;
  const { setClickedCompetitor } = CompetitorsMapSlice;

  /**
   * Clicked & Hovered State
   */
  const { clickedCompetitorIndex, hoveredCompetitorIndex } = useCompetitorsMapState();

  const [clicked, setClicked] = React.useState(false);
  const [sidebarHovered, setSidebarHovered] = React.useState(false);
  const [markerHovered, setMarkerHovered] = React.useState(false);

  useEffect(() => {
    setClicked(index === clickedCompetitorIndex);
    setSidebarHovered(index === hoveredCompetitorIndex);
  }, [clickedCompetitorIndex, hoveredCompetitorIndex]);

  /**
   * Color, ZIndex, Size
   */
  const [color, setColor] = React.useState('#F76E64');
  const [zIndex, setZIndex] = React.useState(1);
  const [size, setSize] = React.useState<{ x: number; y: number }>({ x: 28, y: 35 });
  useEffect(() => {
    // Color
    if (isOwnLocation) {
      if (sidebarHovered || markerHovered) {
        setColor('#003179');
      } else if (clicked) {
        setColor('#003B99');
      } else {
        setColor('#0062FF');
      }
    } else {
      if (sidebarHovered || markerHovered) {
        setColor('#cc3a2d');
      } else if (clicked) {
        setColor('#F44034');
      } else {
        setColor('#F76E64');
      }
    }

    // ZIndex
    if (sidebarHovered || markerHovered) {
      setZIndex(15);
    } else if (clicked) {
      setZIndex(10);
    } else if (isOwnLocation) {
      setZIndex(5);
    } else {
      setZIndex(1);
    }

    // Size
    if (clicked) {
      setSize({ x: 40, y: 48 });
    } else {
      setSize({ x: 28, y: 35 });
    }
  }, [isOwnLocation, clicked, sidebarHovered, markerHovered]);

  /**
   * Icon
   */
  const imgSvg = useMemo(() => {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(defaultMarkerIcon(position ?? '', color))}`;
  }, [color]);

  /**
   * InfoBox
   */
  const [showInfoBox, setShowInfoBox] = useState(false);
  useEffect(() => {
    setShowInfoBox(clicked || sidebarHovered || markerHovered);
  }, [clicked, sidebarHovered, markerHovered]);

  useLayoutEffect(() => {
    if (!showInfoBox || !overlay) return;

    let frame: number;
    // Google Maps moves marker DOM during pan/zoom without a React render.
    const updatePosition = () => {
      const marker = markerRef.current;
      const infoBox = infoBoxRef.current;
      if (marker && infoBox) {
        const markerBounds = marker.getBoundingClientRect();
        const overlayBounds = overlay.getBoundingClientRect();
        const sidebarBounds = overlay.parentElement
          ?.querySelector('[data-competitors-map-sidebar]')
          ?.parentElement?.getBoundingClientRect();
        infoBox.hidden =
          !!sidebarBounds &&
          markerBounds.left < sidebarBounds.right &&
          markerBounds.right > sidebarBounds.left &&
          markerBounds.top < sidebarBounds.bottom &&
          markerBounds.bottom > sidebarBounds.top;
        const scaleX = overlayBounds.width / overlay.offsetWidth || 1;
        const scaleY = overlayBounds.height / overlay.offsetHeight || 1;
        infoBox.style.setProperty('--marker-right', `${(markerBounds.right - overlayBounds.left) / scaleX}px`);
        infoBox.style.setProperty('--marker-bottom', `${(markerBounds.bottom - overlayBounds.top) / scaleY}px`);
      }
      frame = requestAnimationFrame(updatePosition);
    };
    updatePosition();
    return () => cancelAnimationFrame(frame);
  }, [showInfoBox, overlay]);

  const infoBox =
    !isEmailRender && showInfoBox ? (
      <div
        ref={infoBoxRef}
        hidden={!!overlay}
        className={`${styles.infoBox} ${overlay ? styles.infoBoxOverlay : ''} ${clicked ? styles.infoBoxActive : ''}`}
      >
        <CompetitorsMapInfoBox title={companyName} ratingScore={rating} ratingCount={reviewsCount} color={'--n400'} />
      </div>
    ) : null;

  /**
   * Return view
   * ---
   */
  return (
    <GoogleMapsAdvancedMarker
      id={id}
      isJsApiLoaded={isJsApiLoaded}
      pos={{ lat, lng }}
      zIndex={zIndex}
      onClick={
        isEmailRender
          ? undefined
          : () => {
              dispatch(setClickedCompetitor({ index: index }));
            }
      }
    >
      <div
        ref={markerRef}
        className={`${styles.markerWrapper} ${isEmailRender ? styles.staticMarker : ''}`}
        style={{ width: size.x, height: size.y }}
        onMouseEnter={isEmailRender ? undefined : () => setMarkerHovered(true)}
        onMouseLeave={isEmailRender ? undefined : () => setMarkerHovered(false)}
      >
        <img src={imgSvg} width={size.x} height={size.y} className={styles.markerImg} alt="" />
        {overlay ? createPortal(infoBox, overlay) : infoBox}
      </div>
    </GoogleMapsAdvancedMarker>
  );
};
