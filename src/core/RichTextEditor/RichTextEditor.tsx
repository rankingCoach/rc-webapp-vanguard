import './LexicalTheme/LexicalJumpReset.scss';

import { classNames } from '@helpers/classNames';
import { AutoFocusPlugin } from '@lexical/react/LexicalAutoFocusPlugin';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import LexicalErrorBoundary from '@lexical/react/LexicalErrorBoundary';
import { HashtagPlugin } from '@lexical/react/LexicalHashtagPlugin';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { translationService } from '@services/translation.service';
import type { AIAssistantAdjustCallback, AIAssistantKeyword } from '@vanguard/AIAssistant/AIAssistant';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import {
  ControlledValuePlugin,
  DefaultValuePlugin,
  HyperlinkPlugin,
  KeywordPlugin,
  OnChangeContentPlugin,
  OnFocusOnBlurPlugin,
} from 'lexical-toolkit';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { detailsFromEvent, type NonCancelableChangeDetails, withoutCancel } from '../../primitives/core/change-details';

import { RTE_INITIAL_CONFIG } from './RichTextEditor.config';
import styles from './RichTextEditor.module.scss';
import { RteAiAssistant } from './RteAiAssistant/RteAiAssistant';
import { RteLinkEditor } from './RteLinkEditor/RteLinkEditor';
import { RteToolbar } from './RteToolbar/RteToolbar';

export type RichTextEditorValueChangeDetails = NonCancelableChangeDetails<'input-change' | 'imperative'> & {
  plainText: string;
};

type RichTextEditorBaseProps = {
  id?: string;
  defaultValue?: string; // Initial value, must be HTML content
  value?: string; // Controlled state value, must be HTML content | Use to change content from outside of RTE | DO NOT USE UNLESS YOU KNOW WHAT YOU ARE DOING
  placeholder?: string;
  toolbarPortalElem?: HTMLElement;
  toolbarContainerClassName?: string;
  keywords?: string[];
  /** Handed to `aiAdjustCallback` for the `includeKeywords` option. */
  keywordsToInclude?: AIAssistantKeyword[];
  onValueChange?: (html: string, details: RichTextEditorValueChangeDetails) => void;
  onFocus?: () => void;
  onBlur?: () => void;
};

/**
 * The AI assistant (adjusts the selected text) is opt in. With `useAiAssistant` (also a `boolean` that may be `true`),
 * `aiAdjustCallback` is required: the consumer makes the adjust request with its own SDK, Vanguard makes none.
 */
export type RichTextEditorAiProps =
  | {
      useAiAssistant?: false;
      /** Unused without `useAiAssistant`. */
      aiAdjustCallback?: AIAssistantAdjustCallback;
    }
  | {
      useAiAssistant: true;
      /** REQUIRED with `useAiAssistant`: the adjust request for the selected text (see `AIAssistantAdjustCallback`). */
      aiAdjustCallback: AIAssistantAdjustCallback;
    };

export type RichTextEditorProps = RichTextEditorBaseProps & RichTextEditorAiProps;

export const RichTextEditor = (props: RichTextEditorProps) => {
  const {
    id = 'RichTextEditor',
    defaultValue,
    value,
    onValueChange,
    onFocus,
    onBlur,
    placeholder,
    toolbarPortalElem: toolbarPortalElemProp,
    toolbarContainerClassName,
    useAiAssistant = false,
    keywords,
    keywordsToInclude,
    aiAdjustCallback,
  } = props;

  const [floatingAnchor, setFloatingAnchor] = useState<HTMLElement | undefined>();
  const [isLinkEditMode, setIsLinkEditMode] = useState(false);
  const changeEvent = useRef<Event | undefined>(undefined);
  const rememberChangeEvent = useCallback((event: Event) => {
    changeEvent.current = event;
    // Lexical can publish in a microtask queued by a handler that runs after capture.
    queueMicrotask(() => {
      queueMicrotask(() => {
        if (changeEvent.current === event) changeEvent.current = undefined;
      });
    });
  }, []);
  const captureChangeEvent = (event: React.SyntheticEvent) => rememberChangeEvent(event.nativeEvent);

  useEffect(() => {
    if (!floatingAnchor) return;
    floatingAnchor.addEventListener('beforeinput', rememberChangeEvent, true);
    return () => floatingAnchor.removeEventListener('beforeinput', rememberChangeEvent, true);
  }, [floatingAnchor, rememberChangeEvent]);

  const [toolbarPortalElem, setToolbarPortalElem] = useState<HTMLElement | undefined>(toolbarPortalElemProp);
  useEffect(() => setToolbarPortalElem(toolbarPortalElemProp), [toolbarPortalElemProp]);

  /**
   * Return view
   * ---
   */
  return (
    <LexicalComposer initialConfig={RTE_INITIAL_CONFIG}>
      <ComponentContainer
        data-slot="rich-text-editor"
        className={classNames(styles.container, 'vanguard-rich-text-editor-jump-reset notranslate')}
        testId={id}
        id={id}
      >
        <div className={styles.toolbar} ref={(el) => !toolbarPortalElem && el && setToolbarPortalElem(el)}>
          {/** Default Portal position of <RichTextEditorToolbar />, if no "toolbarPortalElem" prop */}
        </div>

        <div
          className={styles.editorWrapper}
          ref={(el) => !floatingAnchor && el && setFloatingAnchor(el)}
          onKeyDownCapture={captureChangeEvent}
          onClickCapture={captureChangeEvent}
          onInputCapture={captureChangeEvent}
          onCutCapture={captureChangeEvent}
          onPasteCapture={captureChangeEvent}
          onDropCapture={captureChangeEvent}
        >
          <RichTextPlugin
            ErrorBoundary={LexicalErrorBoundary as any}
            contentEditable={
              <div className={styles.scroller}>
                <div className={styles.editor}>
                  <ContentEditable className={styles.contentEditable} id="yourContentEditableElementId" />
                </div>
              </div>
            }
            placeholder={
              placeholder ? <p className={styles.placeholder}>{translationService.get(placeholder).value}</p> : null
            }
          />

          <RteToolbar
            className={toolbarContainerClassName}
            toolbarPortalElem={toolbarPortalElem ?? null}
            isLinkEditMode={isLinkEditMode}
            setIsLinkEditMode={setIsLinkEditMode}
          />

          {defaultValue ? <DefaultValuePlugin defaultValue={defaultValue} /> : <></>}
          {value ? <ControlledValuePlugin value={value} /> : <></>}
          {useAiAssistant && aiAdjustCallback && floatingAnchor ? (
            <RteAiAssistant
              anchorElem={floatingAnchor}
              keywordsToInclude={keywordsToInclude ?? []}
              adjustCallback={aiAdjustCallback}
            />
          ) : (
            <></>
          )}

          <HyperlinkPlugin />
          {floatingAnchor ? (
            <RteLinkEditor
              anchorElem={floatingAnchor}
              isLinkEditMode={isLinkEditMode}
              setIsLinkEditMode={setIsLinkEditMode}
            />
          ) : (
            <></>
          )}

          <OnFocusOnBlurPlugin onFocus={onFocus} onBlur={onBlur} />
          <OnChangeContentPlugin
            onHtmlChange={(html, plainText) => {
              const event = changeEvent.current;
              changeEvent.current = undefined;
              const details = withoutCancel(detailsFromEvent(event ? 'input-change' : 'imperative', event));
              onValueChange?.(html, { ...details, plainText } as RichTextEditorValueChangeDetails);
            }}
          />

          <KeywordPlugin phrases={keywords} />
          <TabIndentationPlugin />
          <HistoryPlugin />
          <ListPlugin />
          <TablePlugin />
          <HashtagPlugin />
          <AutoFocusPlugin />
        </div>
      </ComponentContainer>
    </LexicalComposer>
  );
};
