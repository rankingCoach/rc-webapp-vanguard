import { hasCompetitorCoordinates } from '@common/CompetitorsMap/CompetitorsMap.mapper';
import { useCompetitorsMapState } from '@common/CompetitorsMap/use-competitors-map-state';
import { GoogleMapsCircle } from '@vanguard/GoogleMaps';
import React from 'react';

export const CompetitorsMapRadius = () => {
  const { ownBusiness } = useCompetitorsMapState();

  /**
   * We position the overlay starting from the center of the Own Business marker, so it is required
   */
  if (ownBusiness === undefined || !hasCompetitorCoordinates(ownBusiness)) {
    // console.warn("CompetitorsMapRadius| Own Business is undefined");
    return null;
  }

  /**
   * Return view
   */
  return (
    <GoogleMapsCircle
      center={{
        lat: ownBusiness.lat,
        lng: ownBusiness.lng,
      }}
      radius={400}
      options={{
        strokeColor: '#FFFFFF', //variables are not supported by strokeColor
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#84c3df', //variables are not supported by fillColor
        fillOpacity: 0.2,
        zIndex: 1,
      }}
    />
  );
};
