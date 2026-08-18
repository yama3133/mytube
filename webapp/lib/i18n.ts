export type Locale = 'ja' | 'en';

export interface Dictionary {
  appName: string;
  upload: string;
  noVideos: string;
  uploadTitle: string;
  titleLabel: string;
  titleEnLabel: string;
  fileLabel: string;
  statusUploading: string;
  statusProcessing: string;
  statusFailed: string;
  processingMessage: string;
  processingFailed: string;
  presignError: string;
  uploadFailedError: string;
  uploadNetworkError: string;
  delete: string;
  deleteConfirm: string;
  backToLibrary: string;
}

const dictionaries: Record<Locale, Dictionary> = {
  ja: {
    appName: 'mytube',
    upload: 'アップロード',
    noVideos: 'まだ動画がありません。',
    uploadTitle: '動画をアップロード',
    titleLabel: 'タイトル',
    titleEnLabel: '英語タイトル(任意)',
    fileLabel: '動画ファイル',
    statusUploading: 'アップロード中',
    statusProcessing: '処理中',
    statusFailed: '失敗',
    processingMessage: '処理中… もうしばらくすると再生できるようになります。',
    processingFailed: '処理に失敗しました。',
    presignError: 'アップロードURLの発行に失敗しました',
    uploadFailedError: 'S3アップロードに失敗しました',
    uploadNetworkError: 'S3アップロード中にネットワークエラーが発生しました',
    delete: '削除',
    deleteConfirm: 'この動画を削除しますか?',
    backToLibrary: '← ライブラリに戻る',
  },
  en: {
    appName: 'mytube',
    upload: 'Upload',
    noVideos: 'No videos yet.',
    uploadTitle: 'Upload a video',
    titleLabel: 'Title',
    titleEnLabel: 'English title (optional)',
    fileLabel: 'Video file',
    statusUploading: 'Uploading',
    statusProcessing: 'Processing',
    statusFailed: 'Failed',
    processingMessage: 'Processing… it will be ready to play shortly.',
    processingFailed: 'Processing failed.',
    presignError: 'Failed to get an upload URL',
    uploadFailedError: 'S3 upload failed',
    uploadNetworkError: 'Network error during S3 upload',
    delete: 'Delete',
    deleteConfirm: 'Delete this video?',
    backToLibrary: '← Back to library',
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
