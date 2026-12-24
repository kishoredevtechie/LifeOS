import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { Round, ui } from '../ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import X from 'lucide-react-native/icons/x';
import ZoomIn from 'lucide-react-native/icons/zoom-in';
import ZoomOut from 'lucide-react-native/icons/zoom-out';
export function InvoiceViewer({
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

const styles = StyleSheet.create({ tools: { padding: 14 } });
