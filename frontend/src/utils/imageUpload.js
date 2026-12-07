/**
 * Image upload helpers shared by the application.
 * Large photos are resized and compressed in the browser before they are
 * converted to Base64, keeping previews and API requests reasonably small.
 */

export const IMAGE_CONFIG = {
  MAX_FILES: 15,
  MAX_FILE_SIZE: 5 * 1024 * 1024, // hard limit for the processed image
  MAX_SOURCE_FILE_SIZE: 30 * 1024 * 1024, // protect the browser from huge inputs
  MAX_DIMENSIONS: { width: 7000, height: 7000 },
  MAX_SOURCE_DIMENSIONS: { width: 12000, height: 12000 },
  MAX_SOURCE_PIXELS: 64_000_000,
  COMPRESSION_MAX_DIMENSION: 2560,
  COMPRESSION_TARGET_SIZE: 1024 * 1024, // aim for 1 MB per image
  ATTACHMENT_MAX_SIZE: 1024 * 1024, // strict cap for income/expense attachments
  ACCEPTED_FORMATS: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/avif',
    'image/bmp',
    'image/heic',
    'image/heif',
  ],
};

const FORMAT_LABELS = 'JPG, PNG, GIF, WebP, AVIF, BMP, HEIC or HEIF';
const MIN_QUALITY = 0.62;
const MAX_COMPRESSION_ATTEMPTS = 14;
const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/x-png': 'image/png',
  'image/heic-sequence': 'image/heic',
  'image/heif-sequence': 'image/heif',
};

const getFileType = (file) => {
  if (file?.type) {
    const type = file.type.toLowerCase();
    return MIME_ALIASES[type] || type;
  }

  const extension = file?.name?.split('.').pop()?.toLowerCase();
  const typesByExtension = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    bmp: 'image/bmp',
    heic: 'image/heic',
    heif: 'image/heif',
  };

  return typesByExtension[extension] || '';
};

/**
 * Validate the source file before attempting to decode it. Files over the old
 * 5 MB limit are allowed here because they will be compressed before upload.
 */
export const validateImageFile = (file) => {
  const fileType = getFileType(file);

  if (!IMAGE_CONFIG.ACCEPTED_FORMATS.includes(fileType)) {
    return {
      valid: false,
      error: `Unsupported image format. Please use ${FORMAT_LABELS}.`,
    };
  }

  if (file.size > IMAGE_CONFIG.MAX_SOURCE_FILE_SIZE) {
    return {
      valid: false,
      error: `Image is larger than ${IMAGE_CONFIG.MAX_SOURCE_FILE_SIZE / (1024 * 1024)} MB and cannot be processed safely.`,
    };
  }

  return { valid: true, error: null };
};

const loadImage = (file) => new Promise((resolve, reject) => {
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {
    URL.revokeObjectURL(objectUrl);
    resolve(image);
  };
  image.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    reject(new Error('The browser could not decode this image'));
  };
  image.src = objectUrl;
});

const getImageDimensions = (image) => ({
  width: image.naturalWidth || image.width,
  height: image.naturalHeight || image.height,
});

/**
 * Validate source dimensions. Oversized-but-safe images are handled by the
 * compression pipeline; only images that would risk exhausting browser memory
 * are rejected.
 */
export const validateImageDimensions = async (file) => {
  try {
    const image = await loadImage(file);
    const { width, height } = getImageDimensions(image);
    const exceedsSafeDimensions =
      width > IMAGE_CONFIG.MAX_SOURCE_DIMENSIONS.width ||
      height > IMAGE_CONFIG.MAX_SOURCE_DIMENSIONS.height ||
      width * height > IMAGE_CONFIG.MAX_SOURCE_PIXELS;

    if (exceedsSafeDimensions) {
      return {
        valid: false,
        error: `Image resolution is too large to process safely (${width}x${height}px).`,
      };
    }

    return { valid: true, error: null, width, height };
  } catch {
    return {
      valid: false,
      error: 'This image could not be read. Try converting it to JPG, PNG or WebP.',
    };
  }
};

const canvasToBlob = (canvas, type, quality) => new Promise((resolve, reject) => {
  canvas.toBlob(
    (blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Image compression is not supported by this browser'));
    },
    type,
    quality,
  );
});

const formatMb = (bytes) => `${Number((bytes / (1024 * 1024)).toFixed(1))} MB`;

/**
 * Safari (macOS and iOS) cannot encode WebP from a canvas and silently falls
 * back to PNG, which ignores the quality setting and stays large. Use JPEG
 * there instead so quality-based compression still works.
 */
let rasterOutput = null;
const getRasterOutput = () => {
  if (!rasterOutput) {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const supportsWebp = probe.toDataURL('image/webp').startsWith('data:image/webp');
    rasterOutput = supportsWebp
      ? { type: 'image/webp', opaque: false }
      : { type: 'image/jpeg', opaque: true };
  }
  return rasterOutput;
};

const replaceFileExtension = (name, extension) => {
  const baseName = (name || 'image').replace(/\.[^/.]+$/, '');
  return `${baseName}.${extension}`;
};

/**
 * Resize and compress an image. GIFs that already meet the hard limits are
 * preserved so animation is not lost.
 *
 * Pass `maxSize` (bytes) to make that a strict cap: the result is always at
 * or below it, and oversized GIFs are flattened to a still image instead of
 * being rejected.
 */
export const compressImageFile = async (file, dimensions = null, { maxSize } = {}) => {
  const targetSize = maxSize || IMAGE_CONFIG.COMPRESSION_TARGET_SIZE;
  const hardLimit = maxSize || IMAGE_CONFIG.MAX_FILE_SIZE;
  const fileType = getFileType(file);
  const image = await loadImage(file);
  const sourceDimensions = dimensions || getImageDimensions(image);
  const { width: sourceWidth, height: sourceHeight } = sourceDimensions;

  const isGif = fileType === 'image/gif';
  const withinDimensions =
    sourceWidth <= IMAGE_CONFIG.MAX_DIMENSIONS.width &&
    sourceHeight <= IMAGE_CONFIG.MAX_DIMENSIONS.height;
  const needsCompression =
    !withinDimensions ||
    file.size > targetSize ||
    !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(fileType);

  if (!needsCompression) {
    return {
      file,
      compressed: false,
      originalSize: file.size,
      originalWidth: sourceWidth,
      originalHeight: sourceHeight,
      width: sourceWidth,
      height: sourceHeight,
    };
  }

  if (isGif && withinDimensions && file.size <= hardLimit) {
    return {
      file,
      compressed: false,
      originalSize: file.size,
      originalWidth: sourceWidth,
      originalHeight: sourceHeight,
      width: sourceWidth,
      height: sourceHeight,
    };
  }

  if (isGif && !maxSize) {
    throw new Error('Animated GIF is too large. Please use a smaller GIF or convert it to JPG, PNG or WebP.');
  }

  const initialScale = Math.min(
    1,
    IMAGE_CONFIG.COMPRESSION_MAX_DIMENSION / Math.max(sourceWidth, sourceHeight),
  );
  let outputWidth = Math.max(1, Math.round(sourceWidth * initialScale));
  let outputHeight = Math.max(1, Math.round(sourceHeight * initialScale));
  let quality = 0.86;
  let outputBlob = null;
  const output = getRasterOutput();

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: !output.opaque });
  if (!context) throw new Error('Image compression is not available in this browser.');

  // Lower the quality first (keeps text on bills readable), then shrink the
  // dimensions in proportion to how far over the target the image still is.
  for (let attempt = 0; attempt < MAX_COMPRESSION_ATTEMPTS; attempt += 1) {
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    if (output.opaque) {
      // JPEG has no transparency: paint white so transparent areas don't turn black
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, outputWidth, outputHeight);
    } else {
      context.clearRect(0, 0, outputWidth, outputHeight);
    }
    context.drawImage(image, 0, 0, outputWidth, outputHeight);
    outputBlob = await canvasToBlob(canvas, output.type, quality);

    if (outputBlob.size <= targetSize) break;

    if (quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality - 0.08);
    } else {
      const scale = Math.min(0.9, Math.max(0.5, Math.sqrt(targetSize / outputBlob.size) * 0.95));
      outputWidth = Math.max(1, Math.round(outputWidth * scale));
      outputHeight = Math.max(1, Math.round(outputHeight * scale));
    }
  }

  if (!outputBlob || outputBlob.size > hardLimit) {
    throw new Error(`Image could not be compressed below the ${formatMb(hardLimit)} upload limit.`);
  }

  const outputType = outputBlob.type || output.type;
  const compressedFile = new File(
    [outputBlob],
    replaceFileExtension(file.name, outputType === 'image/webp' ? 'webp' : outputType === 'image/png' ? 'png' : 'jpg'),
    { type: outputType, lastModified: file.lastModified },
  );

  return {
    file: compressedFile,
    compressed: true,
    originalSize: file.size,
    originalWidth: sourceWidth,
    originalHeight: sourceHeight,
    width: outputWidth,
    height: outputHeight,
  };
};

/** Convert a file to a Base64 data URL. */
export const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Failed to read image'));
  reader.readAsDataURL(file);
});

/**
 * Validate, compress and convert multiple files for preview/upload.
 * `options.maxSize` (bytes) makes every returned image at or below that size.
 */
export const processImageFiles = async (files, options = {}) => {
  const results = [];
  const errors = [];
  const selectedFiles = Array.from(files || []);

  if (selectedFiles.length > IMAGE_CONFIG.MAX_FILES) {
    errors.push(`Only the first ${IMAGE_CONFIG.MAX_FILES} images were processed.`);
  }

  for (const file of selectedFiles.slice(0, IMAGE_CONFIG.MAX_FILES)) {
    const validation = validateImageFile(file);
    if (!validation.valid) {
      errors.push(`${file.name}: ${validation.error}`);
      continue;
    }

    const dimensionValidation = await validateImageDimensions(file);
    if (!dimensionValidation.valid) {
      errors.push(`${file.name}: ${dimensionValidation.error}`);
      continue;
    }

    try {
      const processed = await compressImageFile(file, {
        width: dimensionValidation.width,
        height: dimensionValidation.height,
      }, options);
      const base64 = await fileToBase64(processed.file);

      results.push({
        base64,
        name: processed.file.name,
        size: processed.file.size,
        type: processed.file.type,
        compressed: processed.compressed,
        originalName: file.name,
        originalSize: processed.originalSize,
        originalWidth: processed.originalWidth,
        originalHeight: processed.originalHeight,
        width: processed.width,
        height: processed.height,
      });
    } catch (error) {
      errors.push(`${file.name}: ${error.message || 'Failed to process image'}`);
    }
  }

  return { images: results, errors };
};

export const getFilesFromDragEvent = (event) => {
  const dataTransfer = event.dataTransfer;
  if (!dataTransfer) return [];

  if (dataTransfer.items) {
    const files = Array.from(dataTransfer.items)
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (files.length > 0) return files;
  }

  return Array.from(dataTransfer.files || []);
};

export const triggerFileInput = (fileInputRef) => {
  fileInputRef?.current?.click();
};
