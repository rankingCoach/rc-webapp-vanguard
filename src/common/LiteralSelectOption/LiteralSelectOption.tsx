import { escapeHtmlText } from '@helpers/escape-html-text';
import { SelectOptionsComponentProps } from '@vanguard/Select/Select';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

/** The select retains raw option values and selected text; only its HTML-parsed menu is encoded. */
export const LiteralSelectOption = (props: SelectOptionsComponentProps) => {
  const { title } = props;
  return (
    <Text type={TextTypes.text} translate={false}>
      {escapeHtmlText(String(title))}
    </Text>
  );
};
