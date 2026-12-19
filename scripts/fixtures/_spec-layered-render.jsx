/**
 * Page for scripts/_layered-css-render.spec.ts: a spread of real Vanguard components from the built dist, under the
 * default look, each in a `<section data-probe="<Name>">`. Bundled by the spec with esbuild (Vite's), loaded once with
 * each stylesheet. Not shipped (`_spec-*` is excluded from the package).
 */
import { Component, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Accordion } from '../../dist/subpaths/Accordion.js';
import { Button, ButtonSizes, ButtonTypes } from '../../dist/subpaths/Button.js';
import { CheckBox } from '../../dist/subpaths/CheckBox.js';
import StatusPill from '../../dist/subpaths/common/StatusPill.js';
import { defineVanguardConfig } from '../../dist/subpaths/config.js';
import { DatePicker } from '../../dist/subpaths/DatePicker.js';
import { Form } from '../../dist/subpaths/Form.js';
import { useFormStore } from '../../dist/subpaths/hooks.js';
import { Input } from '../../dist/subpaths/Input.js';
import { Menu } from '../../dist/subpaths/Menu.js';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '../../dist/subpaths/Modal.js';
import { RadioButton } from '../../dist/subpaths/RadioButton.js';
import { Select } from '../../dist/subpaths/Select.js';
import { Snackbar } from '../../dist/subpaths/Snackbar.js';
import { Switch } from '../../dist/subpaths/Switch.js';
import { Table } from '../../dist/subpaths/Table.js';
import { Tabs } from '../../dist/subpaths/Tabs.js';
import { Tag, TagType } from '../../dist/subpaths/TagList.js';
import { Text, TextTypes } from '../../dist/subpaths/Text.js';
import { Tooltip } from '../../dist/subpaths/Tooltip.js';
import { VanguardThemeProvider } from '../../dist/subpaths/VanguardThemeProvider.js';

window.__probeErrors = [];

class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    window.__probeErrors.push(`${this.props.name}: ${error?.message ?? error}`);
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

const Probe = ({ name, children }) => (
  <section data-probe={name} style={{ marginBottom: 24 }}>
    <Boundary name={name}>{children}</Boundary>
  </section>
);

const InputWithError = () => {
  const form = useFormStore({
    initialValues: { name: '' },
    inputs: { name: { fieldType: 'Input', validation: { required: true } } },
    action: async () => 'ok',
  });
  return (
    <Form config={form.formConfig} action={form.formAction}>
      <Input label="Name" field="name" placeholder="Your name" />
    </Form>
  );
};

const OpenMenu = () => {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <span ref={setAnchor} data-probe-anchor="">
        Menu anchor
      </span>
      {anchor && (
        <Menu
          anchorEl={anchor}
          open
          onOpenChange={() => {}}
          items={[
            { key: 'edit', children: 'Edit' },
            { key: 'delete', children: 'Delete', disabled: true },
            { key: 'archive', children: 'Archive', selected: true },
          ]}
        />
      )}
    </>
  );
};

const Page = () => {
  const [tab, setTab] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [modal, setModal] = useState(false);
  useEffect(() => {
    setMounted(true);
    // an open Menu or Modal takes focus: the spec first blurs the Input (its required error), then opens them
    window.__openOverlays = () => setModal(true);
  }, []);
  return (
    <VanguardThemeProvider config={defineVanguardConfig({ preset: 'default' })}>
      <Probe name="Button">
        {Object.values(ButtonTypes).map((type) =>
          [ButtonSizes.small, ButtonSizes.medium, ButtonSizes.large].filter(Boolean).map((size) => (
            <Button key={`${type}-${size}`} type={type} size={size}>
              {`${type} ${size}`}
            </Button>
          )),
        )}
      </Probe>
      <Probe name="Text">
        {[TextTypes.heading1, TextTypes.heading3, TextTypes.textIntro, TextTypes.text, TextTypes.textHelp, TextTypes.textCaption]
          .filter(Boolean)
          .map((type) => (
            <Text key={type} type={type}>{`Text ${type}`}</Text>
          ))}
        <Text>{'Markup <h3>heading in markup</h3> and <b>bold</b>'}</Text>
      </Probe>
      <Probe name="Input">
        <InputWithError />
      </Probe>
      <Probe name="Select">
        <Select
          label="Country"
          placeholder="Choose"
          options={[
            { key: 'de', value: 'de', title: 'Germany' },
            { key: 'ro', value: 'ro', title: 'Romania' },
          ]}
        />
      </Probe>
      <Probe name="CheckBox">
        <CheckBox checked label="Accept" />
        <CheckBox checked={false} label="Decline" />
      </Probe>
      <Probe name="RadioButton">
        <RadioButton checked inputName="r" labelText="First" onChangeFn={() => {}} theme="standard" value="a" />
        <RadioButton checked={false} inputName="r" labelText="Second" onChangeFn={() => {}} theme="bordered" value="b" />
      </Probe>
      <Probe name="Switch">
        <Switch checked />
        <Switch checked={false} />
      </Probe>
      <Probe name="Tabs">
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          tabs={[
            { label: 'First', component: <div>First panel</div> },
            { label: 'Second', component: <div>Second panel</div> },
          ]}
        />
      </Probe>
      <Probe name="Tag">
        {Object.values(TagType)
          .slice(0, 4)
          .map((type) => (
            <Tag key={type} text={`Tag ${type}`} type={type} />
          ))}
        <StatusPill status="green">Active</StatusPill>
        <StatusPill status="error">Failed</StatusPill>
      </Probe>
      <Probe name="Tooltip">
        <Tooltip.Root>
          <Tooltip.Trigger>
            <Button type={ButtonTypes.default}>Hover me</Button>
          </Tooltip.Trigger>
          <Tooltip.Popup>Tooltip text</Tooltip.Popup>
        </Tooltip.Root>
      </Probe>
      <Probe name="DatePicker">
        <DatePicker locale="en" label="Date" value={Date.UTC(2024, 2, 15)} />
      </Probe>
      <Probe name="Table">
        <Table
          data={{
            columns: [
              { alias: 'name', text: 'Name' },
              { alias: 'city', text: 'City' },
            ],
            collections: [
              { name: 'Alpha', city: 'Berlin' },
              { name: 'Beta', city: 'Cluj' },
            ],
          }}
        />
      </Probe>
      <Probe name="Accordion">
        <Accordion accordionId="probe-acc" summaryChildren="Settings" detailsChildren="More settings" expanded />
        <Accordion accordionId="probe-acc-2" summaryChildren="Closed" detailsChildren="Hidden" />
      </Probe>
      <Probe name="Menu">{mounted && modal && <OpenMenu />}</Probe>
      <Probe name="Snackbar">
        <Snackbar open message="Saved" autoHideDuration={null} />
      </Probe>
      <Probe name="Modal">
        {modal && (
        <Modal>
          <ModalHeader title="Modal title" />
          <ModalBody>Plain text in the body</ModalBody>
          <ModalFooter>
            <Button type={ButtonTypes.primary}>Confirm</Button>
          </ModalFooter>
        </Modal>
        )}
      </Probe>
    </VanguardThemeProvider>
  );
};

createRoot(document.getElementById('root')).render(<Page />);
