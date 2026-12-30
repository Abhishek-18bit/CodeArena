import Editor from '@monaco-editor/react';
import { StyleSheet, View } from 'react-native';
import type { CodeEditorProps } from './CodeEditor.types';

export function CodeEditor({
  language,
  value,
  theme,
  fontSize,
  height = 360,
  onChange,
}: CodeEditorProps) {
  return (
    <View style={[styles.container, { height }]}>
      <Editor
        height={`${height}px`}
        language={language}
        value={value}
        theme={theme === 'dark' ? 'vs-dark' : 'light'}
        onChange={(nextValue) => onChange(nextValue ?? '')}
        options={{
          fontSize,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: 10,
  },
});
