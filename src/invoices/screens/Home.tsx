import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Camera from 'lucide-react-native/icons/camera';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleHelp from 'lucide-react-native/icons/circle-help';
import FileText from 'lucide-react-native/icons/file-text';
import Gallery from 'lucide-react-native/icons/image';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import Search from 'lucide-react-native/icons/search';
import Upload from 'lucide-react-native/icons/upload';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import FlaskConical from 'lucide-react-native/icons/flask-conical';
import { Mark, ReceiptArt } from '../Art';
import { type Invoice, warrantyText } from '../model';
import { Button, green, ink, muted, Round, ui } from '../ui';
import type { Source } from '../files';

function help() {
  Alert.alert(
    'How it works',
    'Attach a JPEG or PDF, or take a photo. Enter your product name, purchase date and warranty. You can add more products from the same bill.\n\nOpen a purchase and tap View invoice to see the bill offline. Deleting the app removes its copies. Keep your originals.',
  );
}
type Props = {
  records: Invoice[];
  pick: (source: Source) => void;
  open: (invoice: Invoice) => void;
};
export function Home({ records, pick, open }: Props) {
  const [query, setQuery] = useState('');
  const matching = records.filter(record =>
    record.items
      .map(item => item.name)
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const empty = !records.length;
  return (
    <ScrollView
      contentContainerStyle={ui.body}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={[ui.spread, styles.top]}>
        <View style={ui.row}>
          <Mark />
          <Text style={styles.brand}>LifeOS</Text>
        </View>
        <Round label="How it works" icon={CircleHelp} onPress={help} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Purchase and{'\n'}Warranty Manager
      </Text>
      {empty && (
        <Text style={styles.intro}>
          Add an invoice to track your purchases and warranty dates.
        </Text>
      )}
      <View style={[styles.hero, !empty && styles.compact]}>
        {empty && <ReceiptArt />}
        <Button
          icon={Upload}
          label="Upload invoice"
          onPress={() => pick('files')}
        />
        {empty && <Text style={styles.support}>PDF or JPEG · Up to 15 MB</Text>}
        <View style={styles.options}>
          <Pressable
            accessibilityRole="button"
            onPress={() => pick('camera')}
            style={({ pressed }) => [styles.option, pressed && ui.pressed]}
          >
            <Camera color={green} size={20} />
            <Text style={ui.link}>Take photo</Text>
          </Pressable>
          <View style={styles.rule} />
          <Pressable
            accessibilityRole="button"
            onPress={() => pick('photos')}
            style={({ pressed }) => [styles.option, pressed && ui.pressed]}
          >
            <Gallery color={green} size={20} />
            <Text style={ui.link}>Photos</Text>
          </Pressable>
        </View>
      </View>
      {empty ? (
        <>
          <View style={styles.private}>
            <LockKeyhole size={14} color={muted} />
            <Text style={ui.note}>Bills are saved on this device</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => pick('sample')}
            style={({ pressed }) => [
              ui.surface,
              ui.row,
              styles.example,
              pressed && ui.pressed,
            ]}
          >
            <View style={styles.flask}>
              <FlaskConical size={23} color="#995d0d" strokeWidth={1.8} />
            </View>
            <View style={ui.fill}>
              <Text style={ui.text}>Try a sample invoice</Text>
              <Text style={ui.note}>Practice entering a purchase</Text>
            </View>
            <ArrowRight size={19} color={green} />
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.section}>
            <Text style={ui.heading}>My purchases</Text>
            <Text style={ui.note}>
              {records.length} {records.length === 1 ? 'invoice' : 'invoices'}
            </Text>
          </View>
          <View style={[ui.row, styles.search]}>
            <Search size={18} color={muted} />
            <TextInput
              accessibilityLabel="Search purchases"
              placeholder="Search by product name"
              placeholderTextColor={muted}
              style={styles.query}
              value={query}
              onChangeText={setQuery}
              clearButtonMode="while-editing"
            />
          </View>
          {matching.map(record => (
            <Pressable
              accessibilityRole="button"
              key={record.id}
              onPress={() => open(record)}
              style={({ pressed }) => [
                ui.surface,
                styles.card,
                pressed && ui.pressed,
              ]}
            >
              <View style={ui.row}>
                <FileText size={18} color={green} />
                <Text numberOfLines={1} style={[ui.text, ui.fill]}>
                  {record.ext.toUpperCase() + ' invoice'}
                </Text>
                <Text style={ui.note}>{record.date}</Text>
                <ChevronRight color={muted} size={18} />
              </View>
              {record.items.map((item, i) => (
                <View style={[ui.spread, styles.product]} key={i}>
                  <View style={ui.fill}>
                    <Text style={ui.text}>{item.name}</Text>
                    <Text style={ui.note}>
                      {warrantyText(item, record.date)}
                    </Text>
                  </View>
                </View>
              ))}
            </Pressable>
          ))}
          {!matching.length && (
            <View style={styles.private}>
              <ReceiptText size={18} color={muted} />
              <Text style={ui.subtitle}>No matching purchases</Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: 12, marginBottom: 24 },
  brand: { fontWeight: '700', fontSize: 22, color: ink, letterSpacing: -0.9 },
  title: {
    fontSize: 35,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -1.35,
    color: ink,
  },
  intro: {
    ...ui.subtitle,
    marginTop: 10,
    fontSize: 16,
    lineHeight: 23,
    maxWidth: 365,
  },
  hero: {
    backgroundColor: '#e2f3eb',
    borderRadius: 26,
    paddingTop: 14,
    paddingBottom: 9,
    paddingHorizontal: 18,
    marginTop: 24,
    gap: 10,
    borderWidth: 1,
    borderColor: '#d5ebe0',
  },
  compact: { paddingTop: 16, paddingBottom: 6 },
  support: { ...ui.note, textAlign: 'center', color: '#47685d' },
  options: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#c4e0d3',
    paddingTop: 4,
    marginTop: 3,
  },
  rule: { width: 1, height: 21, backgroundColor: '#bad7cb' },
  option: { ...ui.row, ...ui.center, flex: 1, minHeight: 48, gap: 8 },
  private: { ...ui.row, ...ui.center, marginTop: 16, gap: 7 },
  example: { marginTop: 26, padding: 15, borderRadius: 18, gap: 12 },
  flask: {
    ...ui.center,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#fff2d8',
  },
  section: { ...ui.spread, marginTop: 26, marginBottom: 14 },
  search: { ...ui.input, marginBottom: 15, paddingVertical: 0 },
  query: { color: ink, flex: 1, minHeight: 46, fontSize: 15 },
  card: { marginBottom: 12, gap: 10 },
  product: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: '#d5e0da',
    paddingTop: 10,
  },
});
