"use client";

import { useRef, useState, DragEvent } from "react";
import { Upload } from "lucide-react";

interface FileDropZoneProps {
  onFile: (file: File) => void;
  accept?: string;
  label?: string;
}

export default function FileDropZone({
  onFile,
  accept,
  label,
}: FileDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      onClick={handleClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
        isDragging
          ? "border-accent/50 bg-accent/5"
          : "border-border/50 bg-deep/50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="hidden"
      />
      <Upload className="w-8 h-8 text-subtext mx-auto mb-3" />
      <p className="text-sm text-text">
        {label || "ドラッグ&ドロップ"}
      </p>
      {accept && (
        <p className="text-[11px] text-subtext mt-1">{accept}</p>
      )}
    </div>
  );
}
