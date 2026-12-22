import { LocationCategoriesList, type LocationCategories } from '@common/LocationCategoriesList/LocationCategoriesList';
import {
  LocationServiceAreasList,
  type LocationServiceAreas,
} from '@common/LocationServiceAreasList/LocationServiceAreasList';
import { OpeningTimes } from '@common/OpeningTimes/OpeningTimes';
import { DiffMethod, useGetTextDifferences } from '@custom-hooks/use-get-text-differences';
import { classNames } from '@helpers/classNames';
import { mergeOvernightIntervalPairs } from '@helpers/opening-hours';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { type RadioData } from '@vanguard/RadioButton/RadioButton';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useState } from 'react';
import styles from './Discrepancy.module.scss';
import {
  type DiscrepancyBusinessType as BusinessType,
  type DiscrepancyCompany as Company,
  type DiscrepancyContactInfos as ContactInfos,
  type DiscrepancyDescription as Description,
  type DiscrepancyDivergency,
  DiscrepancyDivergencyType as ListingDataDivergencyType,
  DiscrepancyEmailScope as EmailScope,
  type DiscrepancyOpeningHours as OpeningHours,
  DiscrepancyPhoneNumberScope as PhoneNumberScope,
  DiscrepancyPhoneNumberType as PhoneNumberType,
  type DiscrepancyPostalAddress as PostalAddress,
  DiscrepancyServiceAreaType as LocationServiceAreasServiceAreaType,
  type DiscrepancySocialMediaLinks as SocialMediaLinks,
  type DiscrepancyWebsite as Website,
} from './Discrepancy.types';

export * from './Discrepancy.types';

export enum DiscrepancySelectionType {
  LOCATION = 'location',
  DIRECTORY = 'directory',
}

export type DiscrepancyProps<TServiceAreas extends LocationServiceAreas = LocationServiceAreas> = {
  locationLabel: string;
  directoryLabel: string;
  className?: string;
  divergency: DiscrepancyDivergency;
  onSelection: (value: DiscrepancySelectionType) => void;
  /** The business type published to Yext (rc-webapp: `useYextPublishedBusinessType()`). */
  yextPublishedBusinessType?: string;
  /** The business type published on Google (rc-webapp: `useGooglePublishedBusinessType()`). */
  googlePublishedBusinessType?: string;
  /**
   * Whether any of the directory's service areas lies outside the location's country (rc-webapp: the
   * `postClientPresenceLocationsServiceAreasNotMatchCountryByLocationId` request). True disables the directory side
   * and shows the notice. A rejection shows no options, as the failed request did.
   */
  checkServiceAreasOutsideCountry: (serviceAreas?: TServiceAreas) => Promise<boolean>;
};

export type DiscrepancyOptions = {
  options: RadioData[];
  fieldReadable: string;
  replacements?: TextReplacements;
};

/** Copy shown on the "Current profile" side of a discrepancy row when the profile round has not run yet. */
export const DISCREPANCY_LOCATION_VALUE_NOT_SET_YET_TEXT =
  'Not set yet — Ado proposes it in the chat after the profile round';

/**
 * True when a discrepancy option's `labelText` carries no visible value — the diff helpers (`getTextDifferences`)
 * render an empty `<div>` when their `originalValue` is empty, and the categories/service-areas branches push a bare
 * `null`. Used to swap the LOCATION side's empty cell for an explanatory placeholder instead of leaving it blank
 * (happens before the profile round has run: the location simply has no data yet to compare against Google's).
 */
export const isEmptyDiscrepancyLabel = (labelText: React.ReactNode): boolean => {
  if (labelText === null || labelText === undefined) {
    return true;
  }
  if (typeof labelText === 'string') {
    return labelText.trim() === '';
  }
  // only a plain DOM element (the diff helpers' `<div>`) is judged by its children: a component such as the list of
  // categories takes its content through its own props and renders it itself
  if (React.isValidElement(labelText) && typeof labelText.type === 'string') {
    const children = (labelText.props as { children?: React.ReactNode }).children;
    if (children === undefined || children === null) {
      return true;
    }
    if (Array.isArray(children)) {
      return children.length === 0;
    }
  }
  return false;
};

export const Discrepancy = <TServiceAreas extends LocationServiceAreas = LocationServiceAreas>(
  props: DiscrepancyProps<TServiceAreas>,
) => {
  const {
    locationLabel,
    directoryLabel,
    className,
    divergency,
    onSelection,
    yextPublishedBusinessType,
    googlePublishedBusinessType,
    checkServiceAreasOutsideCountry,
  } = props;

  const getTextDifferences = useGetTextDifferences();
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [discrepancyOptions, setDiscrepancyOptions] = useState<DiscrepancyOptions[]>([]);
  const [directoryBusinessNameDisabled, setDirectoryBusinessNameDisabled] = useState<boolean>(false);
  const [directoryServiceAreasDisabled, setDirectoryServiceAreasDisabled] = useState<boolean>(false);
  const [showYextBusinessTypeWarning, setShowYextBusinessTypeWarning] = useState<boolean>(false);
  const [showGoogleVerificationWarning, setShowGoogleVerificationWarning] = useState<boolean>(false);

  const yextPublishedType = yextPublishedBusinessType;
  const googlePublishedType = googlePublishedBusinessType;

  const prepareCompany = () => {
    const companyOptions: RadioData[] = [];
    const locationBusinessName = (divergency.dataOnLocation as Company)?.doingBusinessAsName ?? '';
    const directoryBusinessName = (divergency.dataOnDirectory as Company)?.doingBusinessAsName ?? '';

    // check for special chars
    if (directoryBusinessName.search(/[#<>[\]{}*?!`’±;]+|(\.){2,}/g) >= 0) {
      setDirectoryBusinessNameDisabled(true);
    }

    companyOptions.push({
      labelText: getTextDifferences(locationBusinessName, directoryBusinessName, 'rgba(var(--w400-rgb),0.4)'),
      infoText: locationLabel,
      value: DiscrepancySelectionType.LOCATION,
    });
    companyOptions.push({
      labelText: getTextDifferences(directoryBusinessName, locationBusinessName, 'rgba(var(--e400-rgb),0.4)'),
      infoText: directoryLabel,
      value: DiscrepancySelectionType.DIRECTORY,
      disabled: directoryBusinessName.search(/[#<>[\]{}*?!`’±;]+|(\.){2,}/g) >= 0,
    });
    setDiscrepancyOptions([{ options: companyOptions, fieldReadable: 'Company name' }]);
  };

  const getScopeLabel = (scope?: string | null) => {
    switch (scope) {
      case PhoneNumberScope.PHONE:
        return 'Phone number';
      case PhoneNumberScope.ADDITIONALPHONE:
        return 'Additional phone number';
      case PhoneNumberScope.MOBILEPHONE:
        return 'Mobile phone';
      case PhoneNumberScope.WHATSAPP:
        return 'WhatsApp';
      case PhoneNumberScope.SMS:
        return 'SMS';
      case PhoneNumberScope.FAX:
        return 'Fax';
      case EmailScope.BUSINESS:
        return 'Email';
      default:
        return '';
    }
  };

  const prepareContactInfos = () => {
    const discrepanciesContactInfosOptions: DiscrepancyOptions[] = [];

    const locationContactInfos = divergency.dataOnLocation as ContactInfos | undefined;
    const directoryContactInfos = divergency.dataOnDirectory as ContactInfos | undefined;

    const availableContactInfos = [
      {
        type: PhoneNumberType.PHONE,
        scopes: [
          {
            scope: PhoneNumberScope.PHONE,
            label: getScopeLabel(PhoneNumberScope.PHONE),
          },
          {
            scope: PhoneNumberScope.ADDITIONALPHONE,
            label: getScopeLabel(PhoneNumberScope.ADDITIONALPHONE),
          },
          {
            scope: PhoneNumberScope.WHATSAPP,
            label: getScopeLabel(PhoneNumberScope.WHATSAPP),
          },
          {
            scope: PhoneNumberScope.SMS,
            label: getScopeLabel(PhoneNumberScope.SMS),
          },
        ],
      },
    ];

    // If we get data from the directory, we will only iterate through the elements from the directory and compare with the ones from the location.
    if (directoryContactInfos?.elements?.length) {
      const processedScopes = new Set<string>();
      directoryContactInfos?.elements?.forEach((directoryContactInfo) => {
        directoryContactInfo.scope && processedScopes.add(directoryContactInfo.scope);
        const locationContactInfo = locationContactInfos?.elements?.find(
          (e) => e.type === directoryContactInfo.type && e.scope === directoryContactInfo.scope,
        );

        const options: RadioData[] = [];
        options.push({
          labelText: getTextDifferences(
            locationContactInfo?.value ?? '',
            directoryContactInfo.value ?? '',
            'rgba(var(--w400-rgb),0.4)',
          ),
          infoText: locationLabel,
          value: DiscrepancySelectionType.LOCATION,
        });

        options.push({
          labelText: getTextDifferences(
            directoryContactInfo.value ?? '',
            locationContactInfo?.value ?? '',
            'rgba(var(--e400-rgb),0.4)',
          ),
          infoText: directoryLabel,
          value: DiscrepancySelectionType.DIRECTORY,
        });

        const field = getScopeLabel(directoryContactInfo.scope);

        discrepanciesContactInfosOptions.push({ options, fieldReadable: field });
      });

      // Add location elements that are not already processed
      availableContactInfos.forEach((availableContactInfo) => {
        availableContactInfo.scopes.forEach((scope) => {
          if (!processedScopes.has(scope.scope)) {
            const locationContactInfo = locationContactInfos?.elements?.find(
              (e) => e.type === availableContactInfo.type && e.scope === scope.scope,
            );
            if (locationContactInfo) {
              const options: RadioData[] = [];
              options.push({
                labelText: getTextDifferences(locationContactInfo.value ?? '', '', 'rgba(var(--w400-rgb),0.4)'),
                infoText: locationLabel,
                value: DiscrepancySelectionType.LOCATION,
              });

              options.push({
                labelText: getTextDifferences('', locationContactInfo.value ?? '', 'rgba(var(--e400-rgb),0.4)'),
                infoText: directoryLabel,
                value: DiscrepancySelectionType.DIRECTORY,
              });

              discrepanciesContactInfosOptions.push({ options, fieldReadable: scope.label });
            }
          }
        });
      });
    } else {
      // In Google Business Profile not all contact information that is allowed in rC is allowed.
      // The only available data in GBP is phone, with main and additional ones, WhatsApp and SMS.
      availableContactInfos.forEach((availableContactInfo) => {
        availableContactInfo.scopes.forEach((scope) => {
          const locationContactInfo = locationContactInfos?.elements?.find(
            (e) => e.type === availableContactInfo.type && e.scope === scope.scope,
          );
          if (locationContactInfo) {
            const options: RadioData[] = [];
            options.push({
              labelText: getTextDifferences(locationContactInfo.value ?? '', '', 'rgba(var(--w400-rgb),0.4)'),
              infoText: locationLabel,
              value: DiscrepancySelectionType.LOCATION,
            });

            options.push({
              labelText: getTextDifferences('', locationContactInfo.value ?? '', 'rgba(var(--e400-rgb),0.4)'),
              infoText: directoryLabel,
              value: DiscrepancySelectionType.DIRECTORY,
            });

            discrepanciesContactInfosOptions.push({ options, fieldReadable: scope.label });
          }
        });
      });
    }

    setDiscrepancyOptions(discrepanciesContactInfosOptions);
  };

  const prepareWebsite = () => {
    const websiteOptions: RadioData[] = [];

    const locationWebsiteDomain = (divergency.dataOnLocation as Website)?.domain;
    const directoryWebsiteDomain = (divergency.dataOnDirectory as Website)?.domain;

    const locationWebsiteName = [
      locationWebsiteDomain?.needsWww ? 'www.' : '',
      locationWebsiteDomain?.name ?? '',
      locationWebsiteDomain?.path ?? '',
    ].join('');
    const directoryWebsiteName = [
      directoryWebsiteDomain?.needsWww ? 'www.' : '',
      directoryWebsiteDomain?.name ?? '',
      directoryWebsiteDomain?.path ?? '',
    ].join('');

    websiteOptions.push({
      labelText: getTextDifferences(locationWebsiteName, directoryWebsiteName, 'rgba(var(--w400-rgb),0.4)'),
      infoText: locationLabel,
      value: DiscrepancySelectionType.LOCATION,
    });
    websiteOptions.push({
      labelText: getTextDifferences(directoryWebsiteName, locationWebsiteName, 'rgba(var(--e400-rgb),0.4)'),
      infoText: directoryLabel,
      value: DiscrepancySelectionType.DIRECTORY,
    });
    setDiscrepancyOptions([{ options: websiteOptions, fieldReadable: 'Business website' }]);
  };

  const prepareDescription = () => {
    const discrepanciesDescriptionOptions: DiscrepancyOptions[] = [];
    const locationDescriptionName = divergency.dataOnLocation as Description | undefined;
    const directoryDescriptionName = divergency.dataOnDirectory as Description | undefined;
    if (directoryDescriptionName?.long || locationDescriptionName?.long) {
      const descriptionLongOptions: RadioData[] = [];
      descriptionLongOptions.push({
        labelText: getTextDifferences(
          locationDescriptionName?.long ?? '',
          directoryDescriptionName?.long ?? '',
          'rgba(var(--w400-rgb),0.4)',
          DiffMethod.Words,
          0.2,
        ),
        infoText: locationLabel,
        value: DiscrepancySelectionType.LOCATION,
      });
      descriptionLongOptions.push({
        labelText: getTextDifferences(
          directoryDescriptionName?.long ?? '',
          locationDescriptionName?.long ?? '',
          'rgba(var(--e400-rgb),0.4)',
          DiffMethod.Words,
          0.2,
        ),
        infoText: directoryLabel,
        value: DiscrepancySelectionType.DIRECTORY,
      });
      discrepanciesDescriptionOptions.push({
        options: descriptionLongOptions,
        fieldReadable: 'Detailed Description',
      });
    }
    if (directoryDescriptionName?.short || locationDescriptionName?.short) {
      const descriptionShortOptions: RadioData[] = [];
      descriptionShortOptions.push({
        labelText: getTextDifferences(
          locationDescriptionName?.short ?? '',
          directoryDescriptionName?.short ?? '',
          'rgba(var(--w400-rgb),0.4)',
          DiffMethod.Words,
          0.2,
        ),
        infoText: locationLabel,
        value: DiscrepancySelectionType.LOCATION,
      });
      descriptionShortOptions.push({
        labelText: getTextDifferences(
          directoryDescriptionName?.short ?? '',
          locationDescriptionName?.short ?? '',
          'rgba(var(--e400-rgb),0.4)',
          DiffMethod.Words,
          0.2,
        ),
        infoText: directoryLabel,
        value: DiscrepancySelectionType.DIRECTORY,
      });
      discrepanciesDescriptionOptions.push({
        options: descriptionShortOptions,
        fieldReadable: 'Brief description',
      });
    }
    setDiscrepancyOptions(discrepanciesDescriptionOptions);
  };

  const prepareOpeningHours = () => {
    const openingHoursOptions: RadioData[] = [];
    const locationOpeningHours = divergency.dataOnLocation as OpeningHours | undefined;
    const directoryOpeningHours = divergency.dataOnDirectory as OpeningHours | undefined;

    // both sides get the overnight pairs re-joined (BUF-3457) so in-sync data reads identical side-by-side
    const locationOpeningHoursDays = mergeOvernightIntervalPairs(
      locationOpeningHours?.openingHours?.elements?.map((oh) => {
        return {
          dayOfWeek: oh.dayOfWeek ?? '',
          openAllDay: oh.openAllDay ?? false,
          open: oh.open ?? false,
          intervals:
            oh.elements?.map((interval) => {
              return {
                from: interval.from ?? '',
                to: interval.to ?? '',
              };
            }) ?? [],
        };
      }) ?? [],
    );
    const directoryOpeningHoursDays = mergeOvernightIntervalPairs(
      directoryOpeningHours?.openingHours?.elements?.map((oh) => {
        return {
          dayOfWeek: oh.dayOfWeek ?? '',
          openAllDay: oh.openAllDay ?? false,
          open: oh.open ?? false,
          intervals:
            oh.elements?.map((interval) => {
              return {
                from: interval.from ?? '',
                to: interval.to ?? '',
              };
            }) ?? [],
        };
      }) ?? [],
    );
    openingHoursOptions.push({
      labelText: (
        <OpeningTimes
          alwaysOpen={locationOpeningHours?.alwaysOpen ?? false}
          noHoursAvailable={locationOpeningHours?.noHoursAvailable ?? true}
          showAmPm={true} // TO DO: get from BE
          openingHoursDays={locationOpeningHoursDays ?? []}
        ></OpeningTimes>
      ),
      infoText: locationLabel,
      value: DiscrepancySelectionType.LOCATION,
    });
    openingHoursOptions.push({
      labelText: (
        <OpeningTimes
          alwaysOpen={directoryOpeningHours?.alwaysOpen ?? false}
          noHoursAvailable={directoryOpeningHours?.noHoursAvailable ?? true}
          showAmPm={true} // TO DO: get from BE
          openingHoursDays={directoryOpeningHoursDays ?? []}
        ></OpeningTimes>
      ),
      infoText: directoryLabel,
      value: DiscrepancySelectionType.DIRECTORY,
    });

    setDiscrepancyOptions([{ options: openingHoursOptions, fieldReadable: 'Opening hours' }]);
  };

  const prepareAddress = () => {
    const postalAddressOptions: RadioData[] = [];

    const locationPostalAddressName = (divergency.dataOnLocation as PostalAddress)?.formattedAddress ?? '';
    const directoryPostalAddressName = (divergency.dataOnDirectory as PostalAddress)?.formattedAddress ?? '';

    postalAddressOptions.push({
      labelText: getTextDifferences(locationPostalAddressName, directoryPostalAddressName, 'rgba(var(--w400-rgb),0.4)'),
      infoText: locationLabel,
      value: DiscrepancySelectionType.LOCATION,
    });
    postalAddressOptions.push({
      labelText: getTextDifferences(directoryPostalAddressName, locationPostalAddressName, 'rgba(var(--e400-rgb),0.4)'),
      infoText: directoryLabel,
      value: DiscrepancySelectionType.DIRECTORY,
    });

    setDiscrepancyOptions([{ options: postalAddressOptions, fieldReadable: 'Business Address' }]);
  };

  const prepareCategories = () => {
    const categoriesOptions: RadioData[] = [];

    const categoriesOnLocation = divergency.dataOnLocation as LocationCategories | undefined;
    const categoriesOnDirectory = divergency.dataOnDirectory as LocationCategories | undefined;

    categoriesOptions.push(
      {
        labelText: categoriesOnLocation ? <LocationCategoriesList categories={categoriesOnLocation} /> : null,
        infoText: locationLabel,
        value: DiscrepancySelectionType.LOCATION,
      },
      {
        labelText: categoriesOnDirectory ? <LocationCategoriesList categories={categoriesOnDirectory} /> : null,
        infoText: directoryLabel,
        value: DiscrepancySelectionType.DIRECTORY,
      },
    );

    setDiscrepancyOptions([{ options: categoriesOptions, fieldReadable: 'Business categories' }]);
  };

  const prepareServiceAreas = () => {
    const serviceAreasOptions: RadioData[] = [];

    const serviceAreasOnLocation = divergency.dataOnLocation as LocationServiceAreas | undefined;
    // The divergency kind selects the payload shape. Forward the host's directory model intact.
    const serviceAreasOnDirectory = divergency.dataOnDirectory as TServiceAreas | undefined;

    checkServiceAreasOutsideCountry(serviceAreasOnDirectory).then(
      (hasServiceAreasOutsideCountry) => {
        if (hasServiceAreasOutsideCountry) {
          setDirectoryServiceAreasDisabled(true);
        }
        serviceAreasOptions.push(
          {
            labelText: serviceAreasOnLocation ? (
              <LocationServiceAreasList serviceAreas={serviceAreasOnLocation} />
            ) : null,
            infoText: locationLabel,
            value: DiscrepancySelectionType.LOCATION,
          },
          {
            labelText: serviceAreasOnDirectory ? (
              <LocationServiceAreasList serviceAreas={serviceAreasOnDirectory} />
            ) : null,
            infoText: directoryLabel,
            value: DiscrepancySelectionType.DIRECTORY,
            disabled: hasServiceAreasOutsideCountry,
          },
        );

        setDiscrepancyOptions([{ options: serviceAreasOptions, fieldReadable: 'Service areas' }]);
      },
      () => undefined,
    );
  };

  const prepareSocialMediaLinks = () => {
    const discrepanciesSocialMediaOptions: DiscrepancyOptions[] = [];

    const locationSocialMediaLinks = divergency.dataOnLocation as SocialMediaLinks | undefined;
    const directorySocialMediaLinks = divergency.dataOnDirectory as SocialMediaLinks | undefined;

    const allNetworks = new Set<string>();
    if (locationSocialMediaLinks?.elements) {
      locationSocialMediaLinks.elements.forEach((link) => link.network && allNetworks.add(link.network));
    }
    if (directorySocialMediaLinks?.elements) {
      directorySocialMediaLinks.elements.forEach((link) => link.network && allNetworks.add(link.network));
    }

    for (const network of allNetworks) {
      const locationLink = locationSocialMediaLinks?.elements?.find((link) => link.network === network);
      const directoryLink = directorySocialMediaLinks?.elements?.find((link) => link.network === network);

      const options: RadioData[] = [];
      options.push({
        labelText: getTextDifferences(locationLink?.url ?? '', directoryLink?.url ?? '', 'rgba(var(--w400-rgb),0.4)'),
        infoText: locationLabel,
        value: DiscrepancySelectionType.LOCATION,
      });

      options.push({
        labelText: getTextDifferences(directoryLink?.url ?? '', locationLink?.url ?? '', 'rgba(var(--e400-rgb),0.4)'),
        infoText: directoryLabel,
        value: DiscrepancySelectionType.DIRECTORY,
      });

      const networkCapitalized = network ? network.charAt(0).toUpperCase() + network.slice(1).toLowerCase() : '';
      discrepanciesSocialMediaOptions.push({
        options,
        fieldReadable: '%network% Social Media Link',
        replacements: { network: networkCapitalized },
      });
    }

    setDiscrepancyOptions(discrepanciesSocialMediaOptions);
  };

  const prepareBusinessType = () => {
    const businessTypeOptions: RadioData[] = [];

    const locationBusinessType = (divergency.dataOnLocation as BusinessType)?.type ?? '';
    const directoryBusinessType = (divergency.dataOnDirectory as BusinessType)?.type ?? '';

    const getBusinessTypeLabel = (type?: string) => {
      switch (type) {
        case 'BUSINESS_TYPE_UNSPECIFIED':
          return translationService.get('Unspecified', undefined, undefined, hostWritingStyle()).value;
        case 'CUSTOMER_LOCATION_ONLY':
          return translationService.get('Without physical location', undefined, undefined, hostWritingStyle()).value;
        case 'CUSTOMER_AND_BUSINESS_LOCATION':
          return translationService.get('With physical location', undefined, undefined, hostWritingStyle()).value;
        default:
          return type ?? '';
      }
    };

    businessTypeOptions.push({
      labelText: getBusinessTypeLabel(locationBusinessType),
      infoText: locationLabel,
      value: DiscrepancySelectionType.LOCATION,
    });
    businessTypeOptions.push({
      labelText: getBusinessTypeLabel(directoryBusinessType),
      infoText: directoryLabel,
      value: DiscrepancySelectionType.DIRECTORY,
    });
    setDiscrepancyOptions([{ options: businessTypeOptions, fieldReadable: 'Business type' }]);
  };

  const generateOptions = () => {
    switch (divergency.type) {
      case ListingDataDivergencyType.COMPANY:
        prepareCompany();
        break;

      case ListingDataDivergencyType.CONTACTINFOS:
        prepareContactInfos();
        break;

      case ListingDataDivergencyType.WEBSITE:
        prepareWebsite();
        break;

      case ListingDataDivergencyType.DESCRIPTION:
        prepareDescription();
        break;

      case ListingDataDivergencyType.OPENINGHOURS:
        prepareOpeningHours();
        break;

      case ListingDataDivergencyType.POSTAL_ADDRESS:
        prepareAddress();
        break;

      case ListingDataDivergencyType.BUSINESSTYPE:
        prepareBusinessType();
        break;

      case ListingDataDivergencyType.CATEGORIES:
        prepareCategories();
        break;

      case ListingDataDivergencyType.LOCATIONSERVICEAREAS:
        prepareServiceAreas();
        break;

      case ListingDataDivergencyType.SOCIALMEDIALINKS:
        prepareSocialMediaLinks();
        break;
    }
  };

  useEffect(() => {
    generateOptions();
  }, [divergency]);

  return (
    <ComponentContainer>
      {discrepancyOptions.map((discrepancyOption, index) => {
        return (
          <div className={styles.difference} key={index}>
            <div className={classNames(styles.headerMiddleLineHorizontal)}>
              <div className={classNames(styles.headerMiddleButton)}>
                <Text
                  type={TextTypes.text}
                  fontWeight={FontWeights.regular}
                  replacements={discrepancyOption.replacements}
                >
                  {discrepancyOption.fieldReadable}
                </Text>
              </div>
            </div>
            <AnimatedConditional condition={directoryBusinessNameDisabled}>
              <InfoBox
                type={'info'}
                description={
                  'While Google Business Profile allows special characters in the business name, most directories do not. We will use the name you gave us in your current profile to make your profile more consistent.'
                }
              />
            </AnimatedConditional>
            <AnimatedConditional condition={directoryServiceAreasDisabled}>
              <InfoBox
                type={'info'}
                description={
                  "While Google Business Profile allows you to include locations outside of your country, most directories do not. We'll use the service areas you defined in your current profile to make it more consistent."
                }
              />
            </AnimatedConditional>

            <RadioButtonGroup
              value={selectedOption ?? null}
              direction="row"
              formClassName={className}
              options={discrepancyOption.options.map((option) =>
                option.value === DiscrepancySelectionType.LOCATION && isEmptyDiscrepancyLabel(option.labelText)
                  ? {
                      ...option,
                      labelText: (
                        <Text type={TextTypes.text} color="var(--fn-fg-light)">
                          {DISCREPANCY_LOCATION_VALUE_NOT_SET_YET_TEXT}
                        </Text>
                      ),
                    }
                  : option,
              )}
              name={`discrepancy-${divergency.type}`}
              onValueChange={(value) => {
                onSelection && onSelection(value.toString() as DiscrepancySelectionType);
                setSelectedOption(value);
                if (divergency.type === ListingDataDivergencyType.BUSINESSTYPE) {
                  const locType = (divergency.dataOnLocation as BusinessType)?.type;
                  const dirType = (divergency.dataOnDirectory as BusinessType)?.type;
                  setShowYextBusinessTypeWarning(
                    value === DiscrepancySelectionType.DIRECTORY &&
                      dirType === LocationServiceAreasServiceAreaType.CUSTOMER_LOCATION_ONLY &&
                      yextPublishedType === LocationServiceAreasServiceAreaType.CUSTOMER_AND_BUSINESS_LOCATION,
                  );
                  setShowGoogleVerificationWarning(
                    value === DiscrepancySelectionType.LOCATION &&
                      locType === LocationServiceAreasServiceAreaType.CUSTOMER_AND_BUSINESS_LOCATION &&
                      googlePublishedType === LocationServiceAreasServiceAreaType.CUSTOMER_LOCATION_ONLY,
                  );
                }
              }}
              theme={'success'}
              translate={false}
            />

            <AnimatedConditional condition={showYextBusinessTypeWarning} className={styles.infoBox}>
              <InfoBox
                type={'info'}
                description={
                  'Since you already published your business in multiple directories with an address showing, if you choose to hide it now, a few directories will still display your address.'
                }
              />
            </AnimatedConditional>

            <AnimatedConditional condition={showGoogleVerificationWarning} className={styles.infoBox}>
              <InfoBox
                type={'info'}
                description={
                  "If you continue with this selection, Google will initiate a new verification process to confirm your business operates at this address. This might take some time. Don't worry, we'll guide you through each step."
                }
              />
            </AnimatedConditional>
          </div>
        );
      })}
    </ComponentContainer>
  );
};
