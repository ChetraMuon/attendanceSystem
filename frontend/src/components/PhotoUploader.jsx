import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

export default function PhotoUploader({ files = [], onChange, max = 3, disabled = false }) {
  const inputRef = useRef(null);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(next);

    return () => {
      next.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [files]);

  const addFiles = (selected) => {
    const incoming = Array.from(selected || []);
    if (!incoming.length) return;

    const merged = [...files];
    for (const file of incoming) {
      if (merged.length >= max) break;
      if (!file.type.startsWith('image/')) {
        setError('Only image files are supported.');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} is larger than 5 MB.`);
        continue;
      }
      if (!merged.some((item) => item.name === file.name && item.size === file.size)) {
        merged.push(file);
      }
    }

    if (merged.length >= max && incoming.length + files.length > max) {
      setError(`You can upload up to ${max} photos.`);
    }
    onChange?.(merged);
  };

  const removeAt = (index) => {
    setError(null);
    onChange?.(files.filter((_, position) => position !== index));
  };

  return (
    <div className={`photo-uploader ${disabled ? 'is-disabled' : ''}`.trim()}>
      <div className="photo-uploader__grid">
        {previews.map((preview, index) => (
          <figure className="photo-uploader__item" key={`${preview.file.name}-${preview.file.lastModified}`}>
            <img src={preview.url} alt={preview.file.name} />
            {!disabled && (
              <button type="button" onClick={() => removeAt(index)} aria-label="Remove photo">
                <Icon name="x" size={14} />
              </button>
            )}
            <figcaption>{preview.file.name}</figcaption>
          </figure>
        ))}

        {files.length < max && !disabled && (
          <button
            type="button"
            className="photo-uploader__add"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addFiles(event.dataTransfer.files);
            }}
          >
            <Icon name="camera" size={22} />
            <span>Add photo</span>
            <small>JPG, PNG or WebP · max 5 MB</small>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <div className="photo-uploader__meta">
        <span>
          {files.length}/{max} attached
        </span>
        {error && <span className="photo-uploader__error">{error}</span>}
      </div>
    </div>
  );
}
