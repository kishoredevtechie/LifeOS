import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Expand from 'lucide-react-native/icons/expand';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import ZoomIn from 'lucide-react-native/icons/zoom-in';
import ZoomOut from 'lucide-react-native/icons/zoom-out';
import { Button, Round, Nav, ui, green, line } from './ui';
import {
  type Invoice,
  type Product,
  amount,
  newProduct,
  warrantyText,
  validate,
} from './model';

type Props = {
  record: Invoice;
  root: string;
  isNew: boolean;
  back: () => void;
  remove: () => void;
  change: (next: Invoice) => void;
  save: () => void;
};

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [active, focus] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        style={[ui.input, active && styles.active]}
        placeholderTextColor="#768b84"
        autoCorrect={false}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
      />
    </View>
  );
}

function Preview({
  url,
  count,
  initialPage,
  close,
}: {
  url: string;
  count: number;
  initialPage: number;
  close: () => void;
}) {
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState(false);
  const { width, height } = useWindowDimensions();
  const scale = zoom ? 2.4 : 1;
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={ui.screen}>
        <View style={[ui.spread, styles.tools]}>
          <Round icon={X} label="Close preview" onPress={close} />
          <Text style={ui.text}>Invoice preview</Text>
          <Round
            icon={zoom ? ZoomOut : ZoomIn}
            label={zoom ? 'Zoom out' : 'Zoom in'}
            onPress={() => setZoom(!zoom)}
          />
        </View>
        <ScrollView key={String(zoom) + page} horizontal centerContent>
          <ScrollView centerContent>
            <Image
              style={{ width: width * scale, height: (height - 210) * scale }}
              source={{ uri: url + page + '.jpg' }}
              resizeMode="contain"
              accessibilityLabel={'Page ' + (page + 1)}
            />
          </ScrollView>
        </ScrollView>
        <View style={[ui.row, ui.center, styles.tools]}>
          {page > 0 && (
            <Round
              icon={ChevronLeft}
              label="Previous page"
              onPress={() => setPage(page - 1)}
            />
          )}
          <Text style={ui.text}>
            Page {page + 1} of {count}
          </Text>
          {page < count - 1 && (
            <Round
              icon={ChevronRight}
              label="Next page"
              onPress={() => setPage(page + 1)}
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function Review({
  record,
  root,
  isNew,
  back,
  remove,
  change,
  save,
}: Props) {
  const [preview, show] = useState(false);
  const url = root + record.id + '/';
  const previewPage = record.previewPage ?? 0;
  function update(fields: Partial<Invoice>) {
    change({ ...record, ...fields });
  }
  function edit(i: number, fields: Partial<Product>) {
    update({
      items: record.items.map((item, j) =>
        i === j ? { ...item, ...fields } : item,
      ),
    });
  }
  function submit() {
    const message = validate(record);
    if (message) Alert.alert('Check the details', message);
    else save();
  }
  const size =
    record.bytes < 1048576
      ? Math.ceil(record.bytes / 1024) + ' KB'
      : (record.bytes / 1048576).toFixed(1) + ' MB';
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={ui.fill}
    >
      <View style={styles.header}>
        <Nav
          title={isNew ? 'Review invoice' : 'Purchase details'}
          back={back}
          action={
            !isNew && (
              <Round icon={Trash2} label="Delete invoice" onPress={remove} />
            )
          }
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={false}
        contentContainerStyle={[ui.body, styles.form]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview invoice"
          style={({ pressed }) => [ui.row, styles.file, pressed && ui.pressed]}
          onPress={() => show(true)}
        >
          <Image
            source={{ uri: url + previewPage + '.jpg' }}
            resizeMode="cover"
            style={styles.thumbnail}
          />
          <View style={ui.fill}>
            <Text numberOfLines={1} style={ui.text}>
              {record.name}
            </Text>
            <Text style={ui.note}>
              {size} · {record.pageCount}{' '}
              {record.pageCount === 1 ? 'page' : 'pages'}
            </Text>
          </View>
          <Expand color={green} size={19} />
        </Pressable>
        {isNew && (
          <Text style={ui.subtitle}>
            {record.items[0].name
              ? record.date
                ? 'Check the details against your invoice. Fill in any missing information.'
                : 'Check the purchase date on your invoice and enter it below if available.'
              : 'We couldn’t read a product name. Open the preview and enter the details below.'}
          </Text>
        )}
        <View style={ui.surface}>
          <Field
            label="Seller"
            value={record.seller}
            placeholder="Store or marketplace"
            maxLength={140}
            onChangeText={seller => update({ seller })}
          />
          <View style={ui.row}>
            <Field
              label="Purchase date"
              value={record.date}
              placeholder="YYYY-MM-DD"
              inputMode="text"
              maxLength={10}
              onChangeText={date => update({ date })}
            />
            <Field
              label="Currency"
              value={record.currency}
              placeholder="e.g. INR"
              maxLength={3}
              autoCapitalize="characters"
              onChangeText={currency =>
                update({ currency: currency.toUpperCase() })
              }
            />
          </View>
          <Field
            label="Invoice number"
            value={record.number}
            placeholder="Optional"
            maxLength={90}
            onChangeText={number => update({ number })}
          />
        </View>
        <View style={ui.spread}>
          <Text style={ui.heading}>Products ({record.items.length})</Text>
        </View>
        {record.items.map((item, i) => (
          <View key={i} style={ui.surface}>
            <View style={ui.row}>
              <Field
                label={'Product ' + (i + 1)}
                multiline
                value={item.name}
                placeholder="Product name"
                maxLength={240}
                onChangeText={name => edit(i, { name })}
              />
              {record.items.length > 1 && (
                <Round
                  style={styles.drop}
                  label={'Remove product ' + (i + 1)}
                  icon={X}
                  onPress={() =>
                    update({ items: record.items.filter((_, j) => i !== j) })
                  }
                />
              )}
            </View>
            <View style={ui.row}>
              <Field
                label="Quantity"
                inputMode="numeric"
                maxLength={6}
                value={item.quantity}
                onChangeText={quantity => edit(i, { quantity })}
              />
              <Field
                label="Line total"
                value={item.price}
                maxLength={16}
                placeholder="0.00"
                inputMode="decimal"
                onChangeText={price => edit(i, { price: amount(price) })}
              />
            </View>
            <Text style={ui.label}>Warranty</Text>
            <View style={styles.choices}>
              {(['unknown', 'yes', 'none'] as const).map((status, j) => {
                const selected = item.warranty === status;
                return (
                  <Pressable
                    key={status}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[styles.choice, selected && styles.selected]}
                    onPress={() => edit(i, { warranty: status })}
                  >
                    <Text style={selected ? ui.link : ui.subtitle}>
                      {['Unknown', 'Yes', 'None'][j]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {item.warranty === 'yes' && (
              <>
                <View style={ui.row}>
                  <Field
                    label="Months"
                    value={item.months}
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Optional"
                    onChangeText={months => edit(i, { months })}
                  />
                  <Field
                    label="Printed expiry"
                    value={item.expiry}
                    maxLength={10}
                    placeholder="YYYY-MM-DD"
                    onChangeText={expiry => edit(i, { expiry })}
                  />
                </View>
                <Text style={ui.note}>{warrantyText(item, record.date)}</Text>
              </>
            )}
          </View>
        ))}
        <Pressable
          style={[ui.row, ui.center, styles.add]}
          accessibilityRole="button"
          onPress={() => update({ items: [...record.items, newProduct()] })}
        >
          <Plus color={green} size={19} />
          <Text style={ui.link}>Add product</Text>
        </Pressable>
        <Button
          label={isNew ? 'Save purchase' : 'Save changes'}
          icon={Check}
          onPress={submit}
        />
      </ScrollView>
      {preview && (
        <Preview
          url={url}
          count={record.pageCount}
          initialPage={previewPage}
          close={() => show(false)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { ...ui.body, paddingBottom: 0 },
  form: { gap: 18 },
  tools: { padding: 14 },
  file: {
    backgroundColor: '#e2f3eb',
    borderRadius: 16,
    padding: 12,
    paddingRight: 18,
    gap: 14,
  },
  thumbnail: {
    width: 43,
    height: 55,
    borderRadius: 5,
    backgroundColor: 'white',
  },
  field: { flexGrow: 1, flexBasis: 0, gap: 7 },
  active: { borderColor: green },
  choices: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    backgroundColor: '#eff3f1',
    marginTop: -6,
  },
  choice: { ...ui.center, flex: 1, minHeight: 40, borderRadius: 10 },
  selected: { backgroundColor: 'white', borderColor: line, borderWidth: 1 },
  add: { borderColor: line, borderWidth: 1, borderRadius: 14, padding: 14 },
  drop: { marginTop: 21 },
});
