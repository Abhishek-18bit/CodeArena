import { ApiClientError } from '@codearena/api-client';
import type { NoteAttachment } from '@codearena/shared-types';
import { ALLOWED_NOTE_MIME_TYPES, MAX_NOTE_ATTACHMENT_BYTES } from '@codearena/validation';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiClient } from '../../lib/api';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface QueuedNoteFile {
  localId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  webFile: File;
  status: 'queued' | 'hashing' | 'uploading' | 'finalizing' | 'done' | 'error';
  progress: number;
  error?: string;
}

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_NOTE_MIME_TYPES);

const EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};

const INLINE_PREVIEW_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ACCEPT_ATTR = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.md',
  '.docx',
  '.pptx',
  '.zip',
].join(',');

export function resolveAllowedMimeType(fileName: string, reportedType: string): string | null {
  const normalizedReported = reportedType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (normalizedReported && ALLOWED_MIME_SET.has(normalizedReported)) {
    return normalizedReported;
  }
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const mapped = EXTENSION_MIME_MAP[ext];
  if (mapped && ALLOWED_MIME_SET.has(mapped)) {
    return mapped;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileTypeBadge(mimeType: string, fileName: string): string {
  switch (mimeType.toLowerCase()) {
    case 'application/pdf':
      return 'PDF';
    case 'image/png':
    case 'image/jpeg':
    case 'image/webp':
      return 'IMG';
    case 'text/plain':
      return 'TXT';
    case 'text/markdown':
      return 'MD';
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return 'DOCX';
    case 'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      return 'PPTX';
    case 'application/zip':
      return 'ZIP';
    default: {
      const ext = fileName.split('.').pop()?.toUpperCase() ?? 'FILE';
      return ext.slice(0, 5);
    }
  }
}

async function computeSha256Hex(file: File): Promise<string | undefined> {
  if (
    Platform.OS !== 'web' ||
    typeof globalThis.crypto === 'undefined' ||
    !globalThis.crypto.subtle
  ) {
    return undefined;
  }
  try {
    const buffer = await file.arrayBuffer();
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i]!.toString(16).padStart(2, '0');
    }
    return hex;
  } catch {
    return undefined;
  }
}

function putFileWithProgress(
  uploadUrl: string,
  file: File,
  headers: Record<string, string>,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (HTTP ${xhr.status}). Check bucket CORS rules.`));
      }
    };
    xhr.onerror = () => {
      reject(new Error('Network error uploading file to storage. Check bucket CORS rules.'));
    };
    xhr.send(file);
  });
}

export function isStorageUnconfiguredError(err: unknown): boolean {
  return err instanceof ApiClientError && err.statusCode === 503;
}

export async function uploadQueuedNoteFiles(
  classroomId: string,
  noteId: string,
  queue: QueuedNoteFile[],
  onUpdate: (localId: string, patch: Partial<QueuedNoteFile>) => void,
): Promise<{ uploaded: number; failed: QueuedNoteFile[]; unconfigured: boolean }> {
  let uploaded = 0;
  const failed: QueuedNoteFile[] = [];
  let unconfigured = false;

  for (const item of queue) {
    if (item.status === 'done') continue;
    try {
      onUpdate(item.localId, { status: 'hashing', progress: 0, error: undefined });
      const sha256Hash = await computeSha256Hex(item.webFile);

      onUpdate(item.localId, { status: 'uploading', progress: 0 });
      const presign = await apiClient.classrooms.requestNoteUploadUrl(classroomId, {
        fileName: item.fileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        ...(sha256Hash ? { sha256Hash } : {}),
      });

      const putHeaders: Record<string, string> = {
        'Content-Type': item.mimeType,
        ...presign.data.requiredHeaders,
      };
      await putFileWithProgress(presign.data.uploadUrl, item.webFile, putHeaders, (pct) => {
        onUpdate(item.localId, { status: 'uploading', progress: pct });
      });

      onUpdate(item.localId, { status: 'finalizing', progress: 100 });
      await apiClient.classrooms.finalizeNoteAttachment(classroomId, noteId, {
        objectKey: presign.data.objectKey,
        fileName: item.fileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        ...(sha256Hash ? { sha256Hash } : {}),
      });

      onUpdate(item.localId, { status: 'done', progress: 100, error: undefined });
      uploaded += 1;
    } catch (err) {
      if (isStorageUnconfiguredError(err)) {
        unconfigured = true;
      }
      const message =
        err instanceof ApiClientError
          ? err.statusCode === 503
            ? 'File storage is not configured on the server yet.'
            : err.message
          : err instanceof Error
            ? err.message
            : 'Upload failed';
      onUpdate(item.localId, { status: 'error', error: message });
      failed.push({ ...item, status: 'error', error: message });
      if (unconfigured) {
        // Stop remaining requests if S3/R2 isn't configured
        break;
      }
    }
  }

  return { uploaded, failed, unconfigured };
}

interface NoteAttachmentComposerProps {
  queuedFiles: QueuedNoteFile[];
  onAddFiles: (files: QueuedNoteFile[]) => void;
  onRemoveFile: (localId: string) => void;
  onValidationError: (msg: string | null) => void;
  disabled?: boolean;
  storageBanner?: string | null;
}

export function NoteAttachmentComposer({
  queuedFiles,
  onAddFiles,
  onRemoveFile,
  onValidationError,
  disabled = false,
  storageBanner,
}: NoteAttachmentComposerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeHintBox}>
        <Text style={styles.muted}>File uploads are currently available on web.</Text>
      </View>
    );
  }

  function processFileList(list: FileList | null) {
    if (!list || list.length === 0) return;
    const accepted: QueuedNoteFile[] = [];
    const rejectedMessages: string[] = [];

    for (let i = 0; i < list.length; i += 1) {
      const file = list[i]!;
      if (file.size <= 0) {
        rejectedMessages.push(`${file.name}: file is empty`);
        continue;
      }
      if (file.size > MAX_NOTE_ATTACHMENT_BYTES) {
        rejectedMessages.push(`${file.name}: exceeds 25 MB limit`);
        continue;
      }
      const resolvedMime = resolveAllowedMimeType(file.name, file.type);
      if (!resolvedMime) {
        rejectedMessages.push(`${file.name}: unsupported file type`);
        continue;
      }
      accepted.push({
        localId: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name,
        mimeType: resolvedMime,
        sizeBytes: file.size,
        webFile: file,
        status: 'queued',
        progress: 0,
      });
    }

    if (rejectedMessages.length > 0) {
      onValidationError(rejectedMessages.join(' · '));
    } else {
      onValidationError(null);
    }
    if (accepted.length > 0) {
      onAddFiles(accepted);
    }
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    processFileList(e.target.files);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    processFileList(e.dataTransfer?.files ?? null);
  }

  return (
    <View style={styles.composerWrap}>
      <Text style={styles.composerLabel}>Attachments (optional · max 25 MB each)</Text>
      {storageBanner ? (
        <View style={styles.warningBanner}>
          <Text style={styles.warningBannerText}>{storageBanner}</Text>
        </View>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => {
          if (!disabled) inputRef.current?.click();
        }}
        style={{
          border: `1px dashed ${isDragging ? '#22C55E' : 'rgba(255,255,255,0.16)'}`,
          backgroundColor: isDragging ? 'rgba(34, 197, 94, 0.08)' : '#18181B',
          borderRadius: 8,
          padding: '14px 16px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          textAlign: 'center',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          disabled={disabled}
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
        <span style={{ color: '#F4F4F6', fontSize: 13, fontWeight: 600 }}>
          Click to choose files or drag &amp; drop here
        </span>
        <span style={{ color: '#71717A', fontSize: 11 }}>
          PDF, PNG, JPEG, WebP, TXT, Markdown, DOCX, PPTX, ZIP · Stored privately via Pre-Signed URLs
        </span>
      </div>

      {queuedFiles.length > 0 ? (
        <View style={styles.chipList}>
          {queuedFiles.map((q) => (
            <View key={q.localId} style={styles.chipCard}>
              <View style={styles.chipHeader}>
                <View style={styles.chipLeft}>
                  <Badge label={getFileTypeBadge(q.mimeType, q.fileName)} tone="info" size="sm" />
                  <Text style={styles.chipName} numberOfLines={1}>
                    {q.fileName}
                  </Text>
                  <Text style={styles.chipSize}>{formatBytes(q.sizeBytes)}</Text>
                </View>
                <View style={styles.chipActions}>
                  {q.status === 'queued' ? (
                    <Text style={styles.statusMuted}>Ready</Text>
                  ) : q.status === 'hashing' ? (
                    <Text style={styles.statusAmber}>Hashing...</Text>
                  ) : q.status === 'uploading' ? (
                    <Text style={styles.statusEmerald}>{q.progress}%</Text>
                  ) : q.status === 'finalizing' ? (
                    <Text style={styles.statusEmerald}>Saving...</Text>
                  ) : q.status === 'done' ? (
                    <Badge label="Uploaded" tone="success" size="sm" />
                  ) : (
                    <Badge label="Failed" tone="danger" size="sm" />
                  )}
                  {!disabled && q.status !== 'uploading' && q.status !== 'finalizing' ? (
                    <Pressable onPress={() => onRemoveFile(q.localId)}>
                      <Text style={styles.dangerLink}>Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
              {q.status === 'uploading' || q.status === 'finalizing' || q.status === 'done' ? (
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${q.status === 'done' ? 100 : q.progress}%` },
                    ]}
                  />
                </View>
              ) : null}
              {q.error ? <Text style={styles.errorText}>{q.error}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

interface NoteAttachmentListProps {
  classroomId: string;
  attachments: NoteAttachment[];
  isOwner: boolean;
  onChanged: () => void;
  onNotice: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}

export function NoteAttachmentList({
  classroomId,
  attachments,
  isOwner,
  onChanged,
  onNotice,
  onError,
}: NoteAttachmentListProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    fileName: string;
    mimeType: string;
    url: string;
  } | null>(null);

  if (attachments.length === 0) return null;

  async function handleFetchUrl(attachment: NoteAttachment, mode: 'preview' | 'download') {
    setBusyId(attachment.id);
    onError(null);
    try {
      const res = await apiClient.classrooms.getNoteAttachmentDownloadUrl(
        classroomId,
        attachment.id,
      );
      const { downloadUrl, fileName, mimeType } = res.data;

      if (mode === 'preview' && INLINE_PREVIEW_MIMES.has(mimeType.toLowerCase())) {
        if (Platform.OS === 'web') {
          setPreview({ fileName, mimeType, url: downloadUrl });
        } else {
          await Linking.openURL(downloadUrl);
          onNotice(`Opening ${fileName}`);
        }
        return;
      }

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        onNotice(`Opening ${fileName}`);
      } else {
        await Linking.openURL(downloadUrl);
        onNotice(`Downloading ${fileName}...`);
      }
    } catch (err) {
      if (isStorageUnconfiguredError(err)) {
        onError('File storage is not configured on the server yet.');
      } else {
        onError(err instanceof ApiClientError ? err.message : 'Unable to fetch attachment link');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(attachmentId: string) {
    setBusyId(attachmentId);
    onError(null);
    try {
      await apiClient.classrooms.deleteNoteAttachment(classroomId, attachmentId);
      setConfirmDeleteId(null);
      onNotice('Attachment removed');
      onChanged();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to remove attachment');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.listWrap}>
      <Text style={styles.listHeader}>Attachments ({attachments.length})</Text>
      <View style={styles.chipList}>
        {attachments.map((att) => {
          const canPreview = INLINE_PREVIEW_MIMES.has(att.mimeType.toLowerCase());
          const isBusy = busyId === att.id;
          return (
            <View key={att.id} style={styles.chipCard}>
              <View style={styles.chipHeader}>
                <View style={styles.chipLeft}>
                  <Badge
                    label={getFileTypeBadge(att.mimeType, att.fileName)}
                    tone="neutral"
                    size="sm"
                  />
                  <Text style={styles.chipName} numberOfLines={1}>
                    {att.fileName}
                  </Text>
                  <Badge label={`v${att.version}`} tone="info" size="sm" />
                  <Text style={styles.chipSize}>{formatBytes(att.sizeBytes)}</Text>
                </View>

                <View style={styles.chipActions}>
                  {canPreview ? (
                    <Pressable
                      disabled={isBusy}
                      onPress={() => void handleFetchUrl(att, 'preview')}
                      style={styles.actionPill}
                    >
                      <Text style={styles.actionPillText}>Preview</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    disabled={isBusy}
                    onPress={() => void handleFetchUrl(att, 'download')}
                    style={styles.actionPillPrimary}
                  >
                    <Text style={styles.actionPillPrimaryText}>
                      {isBusy ? 'Loading...' : 'Download'}
                    </Text>
                  </Pressable>
                  {isOwner ? (
                    confirmDeleteId === att.id ? (
                      <>
                        <Pressable
                          disabled={isBusy}
                          onPress={() => void handleDelete(att.id)}
                        >
                          <Text style={styles.dangerLink}>Confirm</Text>
                        </Pressable>
                        <Pressable onPress={() => setConfirmDeleteId(null)}>
                          <Text style={styles.statusMuted}>Cancel</Text>
                        </Pressable>
                      </>
                    ) : (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => setConfirmDeleteId(att.id)}
                      >
                        <Text style={styles.dangerLink}>Remove</Text>
                      </Pressable>
                    )
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <Modal
        visible={Boolean(preview)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {preview?.fileName}
              </Text>
              <View style={styles.chipActions}>
                {Platform.OS === 'web' && preview ? (
                  <Pressable
                    onPress={() => {
                      if (typeof window !== 'undefined') {
                        window.open(preview.url, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    style={styles.actionPill}
                  >
                    <Text style={styles.actionPillText}>Open Tab</Text>
                  </Pressable>
                ) : null}
                <Button label="Close" size="sm" variant="secondary" onPress={() => setPreview(null)} />
              </View>
            </View>

            <View style={styles.modalBody}>
              {Platform.OS === 'web' && preview ? (
                preview.mimeType.toLowerCase() === 'application/pdf' ? (
                  <iframe
                    src={preview.url}
                    title={preview.fileName}
                    style={{
                      width: '100%',
                      height: '100%',
                      minHeight: 460,
                      border: 'none',
                      borderRadius: 8,
                      backgroundColor: '#0A0A0B',
                    }}
                  />
                ) : (
                  <img
                    src={preview.url}
                    alt={preview.fileName}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '70vh',
                      objectFit: 'contain',
                      borderRadius: 8,
                      display: 'block',
                      margin: '0 auto',
                    }}
                  />
                )
              ) : (
                <Text style={styles.muted}>Inline preview is available on web.</Text>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  composerWrap: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  composerLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  nativeHintBox: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  warningBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
  },
  warningBannerText: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '500',
  },
  listWrap: {
    gap: 6,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  listHeader: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipList: {
    gap: 6,
  },
  chipCard: {
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  chipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chipLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
    minWidth: 180,
  },
  chipName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  chipSize: {
    color: colors.textMuted,
    fontSize: 11,
  },
  chipActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderBright,
  },
  actionPillText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  actionPillPrimary: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  actionPillPrimaryText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '600',
  },
  statusMuted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  statusAmber: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '600',
  },
  statusEmerald: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '600',
  },
  dangerLink: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    color: colors.danger,
    fontSize: 11,
  },
  progressTrack: {
    height: 4,
    width: '100%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.success,
    borderRadius: 999,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 920,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderBright,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  modalBody: {
    padding: spacing.md,
    minHeight: 480,
    justifyContent: 'center',
  },
});
