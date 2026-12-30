import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <Text key={idx} style={styles.inlineCode}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={idx}>{part}</Text>;
  });
}

export function MarkdownText({ content }: { content: string }) {
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '');
          return (
            <View key={idx} style={styles.codeBlock}>
              <Text style={styles.codeText}>{inner}</Text>
            </View>
          );
        }

        const trimmed = block.trim();
        if (!trimmed) return null;

        return (
          <Text key={idx} style={styles.paragraph}>
            {renderInlineCode(trimmed)}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  paragraph: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 22,
  },
  inlineCode: {
    fontFamily: 'monospace',
    backgroundColor: colors.surfaceAlt,
    color: '#93c5fd',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  codeBlock: {
    backgroundColor: '#020617',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  codeText: {
    fontFamily: 'monospace',
    color: '#e2e8f0',
    fontSize: 13,
    lineHeight: 19,
  },
});
