import type { Language } from '@codearena/shared-types';
import type { EditorTheme } from '../../stores/editor.store';

export interface CodeEditorProps {
  language: Language;
  value: string;
  theme: EditorTheme;
  fontSize: number;
  height?: number;
  onChange: (code: string) => void;
  onCursorChange?: (pos: { line: number; col: number }) => void;
  onDiagnosticsChange?: (counts: { errors: number; warnings: number }) => void;
  onRun?: (code: string) => void;
  onSubmit?: (code: string) => void;
}
