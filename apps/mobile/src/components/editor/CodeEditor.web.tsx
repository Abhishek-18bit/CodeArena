import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react';
import { StyleSheet, View } from 'react-native';
import type { CodeEditorProps } from './CodeEditor.types';

const handleBeforeMount: BeforeMount = (monaco) => {
  monaco.editor.defineTheme('codearena-obsidian', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6B7280', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'F59E0B' },
      { token: 'string', foreground: '34D399' },
      { token: 'number', foreground: '7DD3FC' },
      { token: 'type', foreground: 'E4E4E7' },
    ],
    colors: {
      'editor.background': '#070708',
      'editor.foreground': '#F4F4F6',
      'editor.lineHighlightBackground': '#141418',
      'editorLineNumber.foreground': '#52525B',
      'editorLineNumber.activeForeground': '#A1A1AA',
      'editorCursor.foreground': '#10B981',
      'editor.selectionBackground': '#27272A',
      'editorGutter.background': '#070708',
      'editorWidget.background': '#111114',
      'editorWidget.border': '#27272A',
    },
  });
};

export function CodeEditor({
  language,
  value,
  theme,
  fontSize,
  height = 360,
  onChange,
  onCursorChange,
  onDiagnosticsChange,
}: CodeEditorProps) {
  const handleMount: OnMount = (editor, monaco) => {
    editor.onDidChangeCursorPosition((e) => {
      onCursorChange?.({ line: e.position.lineNumber, col: e.position.column });
    });
    const model = editor.getModel();
    if (model && onDiagnosticsChange) {
      monaco.editor.onDidChangeMarkers((uris: ReadonlyArray<{ toString: () => string }>) => {
        if (!uris.some((u: { toString: () => string }) => u.toString() === model.uri.toString())) {
          return;
        }
        const markers = monaco.editor.getModelMarkers({ resource: model.uri });
        let errors = 0;
        let warnings = 0;
        for (const m of markers) {
          if (m.severity === monaco.MarkerSeverity.Error) errors += 1;
          else if (m.severity === monaco.MarkerSeverity.Warning) warnings += 1;
        }
        onDiagnosticsChange({ errors, warnings });
      });
    }
  };

  return (
    <View style={[styles.container, { height }]}>
      <Editor
        height={`${height}px`}
        language={language}
        value={value}
        theme={theme === 'dark' ? 'codearena-obsidian' : 'light'}
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        onChange={(nextValue) => onChange(nextValue ?? '')}
        options={{
          fontSize,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
          padding: { top: 12, bottom: 12 },
          renderLineHighlight: 'line',
          lineNumbersMinChars: 3,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#070708',
  },
});
