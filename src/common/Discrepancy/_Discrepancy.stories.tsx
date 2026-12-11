import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { Discrepancy } from './Discrepancy';
import { type Story } from './stories/_Discrepancy.default';
import { BusinessTypeDiscrepancy as _BusinessTypeDiscrepancy } from './stories/BusinessType.story';
import {
  CompanyDiscrepancy as _CompanyDiscrepancy,
  CompanyDiscrepancyMissingDataOnLocation as _CompanyDiscrepancyMissingDataOnLocation,
} from './stories/Company.story';
import {
  ContactInfoDiscrepancy as _ContactInfoDiscrepancy,
  ContactInfoDiscrepancyMissingDataOnDirectory as _ContactInfoDiscrepancyMissingDataOnDirectory,
  ContactInfoDiscrepancyMissingDataOnLocation as _ContactInfoDiscrepancyMissingDataOnLocation,
  ContactInfoDiscrepancyNoDataOnDirectory as _ContactInfoDiscrepancyNoDataOnDirectory,
  ContactInfoDiscrepancySpecialCase as _ContactInfoDiscrepancySpecialCase,
} from './stories/ContactInfo.story';
import {
  DescriptionDiscrepancy as _DescriptionDiscrepancy,
  DescriptionLongDiscrepancy as _DescriptionLongDiscrepancy,
  DescriptionMinorDiffDiscrepancy as _DescriptionMinorDiffDiscrepancy,
  DescriptionWithLineBreaksDiscrepancy as _DescriptionWithLineBreaksDiscrepancy,
} from './stories/Description.story';
import { PostalAddressDiscrepancy as _PostalAddressDiscrepancy } from './stories/PostalAddress.story';
import {
  SocialMediaLinksDiscrepancy as _SocialMediaLinksDiscrepancy,
  SocialMediaLinksDiscrepancyMissingDataOnDirectory as _SocialMediaLinksDiscrepancyMissingDataOnDirectory,
  SocialMediaLinksDiscrepancyMissingDataOnLocation as _SocialMediaLinksDiscrepancyMissingDataOnLocation,
  SocialMediaLinksDiscrepancyNoDataOnDirectory as _SocialMediaLinksDiscrepancyNoDataOnDirectory,
  SocialMediaLinksDiscrepancySpecialCase as _SocialMediaLinksDiscrepancySpecialCase,
} from './stories/SocialMediaLinks.story';
import { WebsiteDiscrepancy as _WebsiteDiscrepancy } from './stories/Website.story';

const meta = SbDecorator({
  title: 'BuildingBlocks/Discrepancy',
  component: Discrepancy,
  extra: {
    ...disableControls(['']),
  },
});

export default { ...meta };

export const SocialMediaLinksDiscrepancy: Story = { ..._SocialMediaLinksDiscrepancy };
export const SocialMediaLinksDiscrepancyMissingDataOnLocation: Story = {
  ..._SocialMediaLinksDiscrepancyMissingDataOnLocation,
};
export const SocialMediaLinksDiscrepancyMissingDataOnDirectory: Story = {
  ..._SocialMediaLinksDiscrepancyMissingDataOnDirectory,
};
export const SocialMediaLinksDiscrepancyNoDataOnDirectory: Story = { ..._SocialMediaLinksDiscrepancyNoDataOnDirectory };
export const SocialMediaLinksDiscrepancySpecialCase: Story = { ..._SocialMediaLinksDiscrepancySpecialCase };

export const ContactInfoDiscrepancy: Story = { ..._ContactInfoDiscrepancy };
export const ContactInfoDiscrepancyMissingDataOnLocation: Story = { ..._ContactInfoDiscrepancyMissingDataOnLocation };
export const ContactInfoDiscrepancyMissingDataOnDirectory: Story = { ..._ContactInfoDiscrepancyMissingDataOnDirectory };
export const ContactInfoDiscrepancyNoDataOnDirectory: Story = { ..._ContactInfoDiscrepancyNoDataOnDirectory };
export const ContactInfoDiscrepancySpecialCase: Story = { ..._ContactInfoDiscrepancySpecialCase };

export const DescriptionDiscrepancy: Story = { ..._DescriptionDiscrepancy };
export const DescriptionMinorDiffDiscrepancy: Story = { ..._DescriptionMinorDiffDiscrepancy };
export const DescriptionWithLineBreaksDiscrepancy: Story = { ..._DescriptionWithLineBreaksDiscrepancy };
export const DescriptionLongDiscrepancy: Story = { ..._DescriptionLongDiscrepancy };

export const CompanyDiscrepancy: Story = { ..._CompanyDiscrepancy };
export const CompanyDiscrepancyMissingDataOnLocation: Story = { ..._CompanyDiscrepancyMissingDataOnLocation };
export const WebsiteDiscrepancy: Story = { ..._WebsiteDiscrepancy };
export const PostalAddressDiscrepancy: Story = { ..._PostalAddressDiscrepancy };
export const BusinessTypeDiscrepancy: Story = { ..._BusinessTypeDiscrepancy };
