import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet } from 'react-native';

import { ThemedText, ThemedView } from '@/components/Themed';
import { useI18n } from '@/contexts/I18nContext';

export default function ModalScreen() {
  const { t } = useI18n();
  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title">{t('howWorks')}</ThemedText>
        <ThemedText style={styles.paragraph}>{t('desc1')}</ThemedText>

        <ThemedText type="subtitle" style={styles.subheading}>
          {t('presetsTitle')}
        </ThemedText>
        <ThemedText style={styles.paragraph}>{t('presetsBody')}</ThemedText>

        <ThemedText type="subtitle" style={styles.subheading}>
          {t('tipsTitle')}
        </ThemedText>
        <ThemedText style={styles.listItem}>- {t('tip1')}</ThemedText>
        <ThemedText style={styles.listItem}>- {t('tip2')}</ThemedText>
        <ThemedText style={styles.listItem}>- {t('tip3')}</ThemedText>
      </ScrollView>
      <StatusBar style="light" />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  content: {
    paddingBottom: 16,
  },
  paragraph: {
    lineHeight: 20,
    marginBottom: 8,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 4,
  },
  listItem: {
    lineHeight: 20,
    marginBottom: 4,
  },
});
