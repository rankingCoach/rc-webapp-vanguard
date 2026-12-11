import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { Discrepancy, DiscrepancyDivergencyType, DiscrepancyProps } from '../Discrepancy';
import { defaultProps, type Story } from './_Discrepancy.default';

export default {};

const DESCRIPTION_OBJ_TYPE = 'App_Domain_Presence_Entities_Locations_Description_Description';

export const DescriptionDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.DESCRIPTION,
        dataOnLocation: {
          long: 'Our coffee shop offers the finest artisan coffee and freshly baked pastries in the heart of the city. Visit us for a warm and welcoming experience.',
          short: 'Premium artisan coffee and pastries.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          long: 'Best coffee in town. Come visit us!',
          short: 'Good coffee.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
      },
    };
    const propsMock = mapStorybookActionToProps(props as any, storyProps);
    return (
      <div>
        <Discrepancy {...propsMock} />
      </div>
    );
  },
};

// Two long descriptions that are almost identical apart from a handful of typos. This is the common
// real-world case and the one that exercises word-level highlighting: each differing word is
// highlighted inline inside the flowing paragraph, with no forced line breaks around the highlights.
export const DescriptionMinorDiffDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.DESCRIPTION,
        dataOnLocation: {
          long: 'Willkommen bei Otak Test. Wir sind Ihr kompetenter Partner für professionelle Testdienstleistungen und Qualitätsprüfungen. Unser erfahrenes Team bietet präzise Analyhsen und zuverlässige Ergesbnisse, um die höchsten Standards für Ihre Produkte und Prozessse sicherzustellen. Wir esngagieren uns für Exzellenz und Gensauigkeit in jeder Phasse der Prüfung.',
          short: 'Otak Test bietet professionelle Dienstleistungen und fachkundige Beratunng für Ihr Unternehmen.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          long: 'Willkommen bei Otak Test. Wir sind Ihr kompetenter Partner für professionelle Testdienstleistungen und Qualitätsprüfungen. Unser erfahrenes Team bietet präzise Analysen und zuverlässige Ergebnisse, um die höchsten Standards für Ihre Produkte und Prozesse sicherzustellen. Wir engagieren uns für Exzellenz und Genauigkeit in jeder Phase der Prüfung.',
          short: 'Otak Test bietet professionelle Dienstleistungen und fachkundige Beratung für Ihr Unternehmen.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
      },
    };
    const propsMock = mapStorybookActionToProps(props as any, storyProps);
    return (
      <div>
        <Discrepancy {...propsMock} />
      </div>
    );
  },
};

// The location description carries hard "\n" line breaks in the stored value (as real descriptions
// often do). They must collapse to spaces so the text flows and wraps naturally instead of breaking
// mid-sentence, while the "professionele" typo is still highlighted inline.
export const DescriptionWithLineBreaksDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.DESCRIPTION,
        dataOnLocation: {
          long: 'Willkommen bei Otak Test.\nWir bieten professionele Testdienstleistungen\nund umfassende Qualitätsprüfungen für Ihr Unternehmen.',
          short: 'Otak Test bietet stets professionele und zuverlässige\nDienstleistungen für Ihr Unternehmen.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          long: 'Willkommen bei Otak Test. Wir bieten professionelle Testdienstleistungen und umfassende Qualitätsprüfungen für Ihr Unternehmen.',
          short: 'Otak Test bietet stets professionelle und zuverlässige Dienstleistungen für Ihr Unternehmen.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
      },
    };
    const propsMock = mapStorybookActionToProps(props as any, storyProps);
    return (
      <div>
        <Discrepancy {...propsMock} />
      </div>
    );
  },
};

export const DescriptionLongDiscrepancy: Story = {
  render: (props) => {
    const storyProps: DiscrepancyProps = {
      ...defaultProps,
      locationLabel: 'Your Profile',
      directoryLabel: 'Directory',
      divergency: {
        ...defaultProps.divergency,
        type: DiscrepancyDivergencyType.DESCRIPTION,
        dataOnLocation: {
          long: 'Besuchen Sie unsebe Zahnarztpraxis Sympathisch, kompetent, modern - Ihre unsere Zahnarztpraxis in Ellwangen',
          short: 'Good coffee.test',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
        dataOnDirectory: {
          long: 'Besuchen Sie unsere Zahnarztpraxis kompetent, und überzeugen Sie sich von unserer zahnmedizinischen Kompetenz und persönlichen Betreuung. Besonders für Angstpatienten bieten wir seit vielen Jahren eine einfühlsame Behandlung in entspannter, familiärer Atmosphäre. Unser erfahrenes Team legt höchsten Wert auf Qualität, moderne Verfahren und aktuellstes Fachwissen. Dank unserer zwei erfahrenen Zahnärzte erhalten Sie bei uns ein umfassendes Behandlungsspektrum aus allen Bereichen der Zahnmedizin. Wir freuen uns auf Ihren baldigen Besuch!',
          short: 'Good coffee.',
          objectType: DESCRIPTION_OBJ_TYPE,
        } as any,
      },
    };
    const propsMock = mapStorybookActionToProps(props as any, storyProps);
    return (
      <div>
        <Discrepancy {...propsMock} />
      </div>
    );
  },
};
