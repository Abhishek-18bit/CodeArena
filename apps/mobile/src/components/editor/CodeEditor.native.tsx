import {
  nativeToWebViewMessageSchema,
  webViewToNativeMessageSchema,
  type NativeToWebViewMessage,
} from '@codearena/validation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { CodeEditorProps } from './CodeEditor.types';

const MONACO_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <style>
      html, body, #editor { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #1e1e1e; }
    </style>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs/loader.min.js"></script>
  </head>
  <body>
    <div id="editor"></div>
    <script>
      let editorInstance = null;
      let suppressChange = false;

      function postToNative(type, payload) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
        }
      }

      require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs' } });
      require(['vs/editor/editor.main'], function () {
        editorInstance = monaco.editor.create(document.getElementById('editor'), {
          value: '',
          language: 'cpp',
          theme: 'vs-dark',
          fontSize: 14,
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          wordWrap: 'on'
        });

        editorInstance.onDidChangeModelContent(function () {
          if (suppressChange) return;
          postToNative('CODE_CHANGED', { sourceCode: editorInstance.getValue() });
        });

        postToNative('EDITOR_READY', {});
      });

      function handleNativeMessage(raw) {
        if (!editorInstance) return;
        try {
          const msg = JSON.parse(raw);
          if (msg.type === 'INIT_EDITOR') {
            suppressChange = true;
            monaco.editor.setModelLanguage(editorInstance.getModel(), msg.payload.language);
            editorInstance.setValue(msg.payload.sourceCode || '');
            monaco.editor.setTheme(msg.payload.theme === 'dark' ? 'vs-dark' : 'vs');
            editorInstance.updateOptions({ fontSize: msg.payload.fontSize || 14 });
            suppressChange = false;
          } else if (msg.type === 'SET_LANGUAGE') {
            monaco.editor.setModelLanguage(editorInstance.getModel(), msg.payload.language);
          } else if (msg.type === 'SET_CODE') {
            if (editorInstance.getValue() !== msg.payload.sourceCode) {
              suppressChange = true;
              editorInstance.setValue(msg.payload.sourceCode || '');
              suppressChange = false;
            }
          } else if (msg.type === 'SET_THEME') {
            monaco.editor.setTheme(msg.payload.theme === 'dark' ? 'vs-dark' : 'vs');
          } else if (msg.type === 'SET_FONT_SIZE') {
            editorInstance.updateOptions({ fontSize: msg.payload.fontSize });
          }
        } catch (e) {}
      }

      document.addEventListener('message', function (e) { handleNativeMessage(e.data); });
      window.addEventListener('message', function (e) { handleNativeMessage(e.data); });
    </script>
  </body>
</html>`;

export function CodeEditor({
  language,
  value,
  theme,
  fontSize,
  height = 360,
  onChange,
  onRun,
  onSubmit,
}: CodeEditorProps) {
  const webViewRef = useRef<WebView>(null);
  const [isReady, setIsReady] = useState(false);

  const sendMessage = useMemo(
    () => (message: NativeToWebViewMessage) => {
      const validated = nativeToWebViewMessageSchema.safeParse(message);
      if (!validated.success || !webViewRef.current) return;
      webViewRef.current.postMessage(JSON.stringify(validated.data));
    },
    [],
  );

  useEffect(() => {
    if (!isReady) return;
    sendMessage({
      type: 'INIT_EDITOR',
      payload: { language, sourceCode: value, theme, fontSize },
    });
  }, [isReady]);

  useEffect(() => {
    if (isReady) sendMessage({ type: 'SET_LANGUAGE', payload: { language } });
  }, [isReady, language, sendMessage]);

  useEffect(() => {
    if (isReady) sendMessage({ type: 'SET_CODE', payload: { sourceCode: value } });
  }, [isReady, value, sendMessage]);

  useEffect(() => {
    if (isReady) sendMessage({ type: 'SET_THEME', payload: { theme } });
  }, [isReady, theme, sendMessage]);

  useEffect(() => {
    if (isReady) sendMessage({ type: 'SET_FONT_SIZE', payload: { fontSize } });
  }, [isReady, fontSize, sendMessage]);

  function handleMessage(event: WebViewMessageEvent) {
    try {
      const parsedJson = JSON.parse(event.nativeEvent.data) as unknown;
      const validated = webViewToNativeMessageSchema.safeParse(parsedJson);
      if (!validated.success) return;

      const message = validated.data;
      if (message.type === 'EDITOR_READY') {
        setIsReady(true);
      } else if (message.type === 'CODE_CHANGED') {
        onChange(message.payload.sourceCode);
      } else if (message.type === 'RUN_CODE') {
        onRun?.(message.payload.sourceCode);
      } else if (message.type === 'SUBMIT_CODE') {
        onSubmit?.(message.payload.sourceCode);
      }
    } catch {
      // Ignore malformed bridge payloads
    }
  }

  return (
    <View style={[styles.container, { height }]}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: MONACO_HTML }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        style={styles.webview}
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
  webview: {
    flex: 1,
    backgroundColor: '#1e1e1e',
  },
});
