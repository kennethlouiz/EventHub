import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Check,
    Crop,
    ImagePlus,
    Maximize2,
    Move,
    RefreshCw,
    RotateCw,
    SlidersHorizontal,
    Trash2,
    UploadCloud,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type AspectRatioKey = '16:9' | '21:9' | '3:1' | '4:3' | '1:1';

interface AspectRatioConfig {
    label: string;
    description: string;
    ratio: number;
    width: number;
    height: number;
}

const ASPECT_RATIOS: Record<AspectRatioKey, AspectRatioConfig> = {
    '16:9': {
        label: '16:9',
        description: 'Standard Event Banner (Recommended)',
        ratio: 16 / 9,
        width: 1920,
        height: 1080,
    },
    '21:9': {
        label: '21:9',
        description: 'Ultrawide Hero Banner',
        ratio: 21 / 9,
        width: 1920,
        height: 823,
    },
    '3:1': {
        label: '3:1',
        description: 'Header Panorama',
        ratio: 3 / 1,
        width: 1800,
        height: 600,
    },
    '4:3': {
        label: '4:3',
        description: 'Classic Display',
        ratio: 4 / 3,
        width: 1600,
        height: 1200,
    },
    '1:1': {
        label: '1:1',
        description: 'Square Card',
        ratio: 1,
        width: 1200,
        height: 1200,
    },
};

interface BannerImageUploaderProps {
    value: File | null;
    onChange: (file: File | null) => void;
    initialUrl?: string | null;
    disabled?: boolean;
    error?: string;
    className?: string;
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BannerImageUploader({
    value,
    onChange,
    initialUrl,
    disabled = false,
    error,
    className,
}: BannerImageUploaderProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isAdjustOpen, setIsAdjustOpen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isAdjusted, setIsAdjusted] = useState(false);
    const [originalFile, setOriginalFile] = useState<File | null>(null);

    // Synchronize local preview URL when `value` or `initialUrl` changes
    useEffect(() => {
        if (value) {
            const url = URL.createObjectURL(value);
            setPreviewUrl(url);
            return () => {
                URL.revokeObjectURL(url);
            };
        } else if (initialUrl) {
            setPreviewUrl(initialUrl);
            setIsAdjusted(false);
        } else {
            setPreviewUrl(null);
            setIsAdjusted(false);
        }
    }, [value, initialUrl]);

    const handleFileSelect = (file: File | null) => {
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast.error('Please select an image file (PNG, JPG, WebP, etc.).');
            return;
        }

        // 10MB sanity check
        if (file.size > 10 * 1024 * 1024) {
            toast.error('The selected image is larger than 10MB. Please select a smaller image.');
            return;
        }

        setOriginalFile(file);
        setIsAdjusted(false);
        onChange(file);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        if (disabled) return;

        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleRemove = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange(null);
        setOriginalFile(null);
        setIsAdjusted(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleApplyAdjusted = (adjustedFile: File) => {
        setIsAdjusted(true);
        onChange(adjustedFile);
        setIsAdjustOpen(false);
        toast.success('Banner adjusted and resized successfully!');
    };

    const hasActiveBanner = Boolean(previewUrl);

    return (
        <div className={cn('space-y-2', className)}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                disabled={disabled}
                onChange={handleInputChange}
                className="hidden"
            />

            {!hasActiveBanner ? (
                // Dropzone when no banner is chosen
                <div
                    onClick={() => !disabled && fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    className={cn(
                        'group relative flex min-h-[170px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200',
                        isDragging
                            ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                            : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/40 dark:bg-muted/10 dark:hover:bg-muted/20',
                        disabled && 'pointer-events-none opacity-60',
                        error && 'border-destructive/60 bg-destructive/5'
                    )}
                >
                    <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-xs transition-transform duration-200 group-hover:scale-110">
                        <ImagePlus className="size-6 text-muted-foreground group-hover:text-foreground" />
                    </div>

                    <div className="mt-3 space-y-1">
                        <p className="text-sm font-medium text-foreground">
                            <span className="text-primary underline-offset-4 group-hover:underline">
                                Click to choose banner
                            </span>{' '}
                            or drag and drop
                        </p>
                        <p className="text-xs text-muted-foreground">
                            16:9 widescreen recommended • PNG, JPG, WebP up to 4MB
                        </p>
                    </div>

                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-2xs backdrop-blur-xs">
                        <SlidersHorizontal className="size-3" />
                        Includes instant banner cropper & resize tool
                    </div>
                </div>
            ) : (
                // Preview Card with Live Aspect Ratio & Controls
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all">
                    {/* 16:9 Visual Preview Viewport */}
                    <div className="group relative aspect-video w-full overflow-hidden bg-neutral-950">
                        <img
                            src={previewUrl!}
                            alt="Banner preview"
                            className="size-full object-cover transition-transform duration-300"
                        />

                        {/* Top Overlay Badges */}
                        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 bg-gradient-to-b from-black/70 via-black/30 to-transparent">
                            <div className="flex items-center gap-2">
                                {isAdjusted ? (
                                    <Badge className="bg-emerald-600/90 text-white hover:bg-emerald-600 border-0 backdrop-blur-xs shadow-xs text-xs font-semibold">
                                        <Check className="mr-1 size-3" /> Adjusted & Resized
                                    </Badge>
                                ) : value ? (
                                    <Badge className="bg-primary/90 text-primary-foreground border-0 backdrop-blur-xs shadow-xs text-xs font-semibold">
                                        New Banner Selected
                                    </Badge>
                                ) : (
                                    <Badge variant="secondary" className="backdrop-blur-xs text-xs font-semibold">
                                        Current Banner
                                    </Badge>
                                )}

                                <span className="hidden sm:inline-flex rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-xs">
                                    16:9 Display Preview
                                </span>
                            </div>

                            {/* Top Right Quick Remove */}
                            {!disabled && (
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="destructive"
                                    className="size-8 rounded-lg opacity-80 transition-opacity hover:opacity-100 shadow-sm"
                                    onClick={handleRemove}
                                    title="Remove banner"
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            )}
                        </div>

                        {/* Bottom Information Overlay */}
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end justify-between">
                            <div className="text-white drop-shadow-xs max-w-[65%]">
                                {value ? (
                                    <>
                                        <p className="truncate text-xs font-semibold leading-tight">{value.name}</p>
                                        <p className="text-[11px] text-white/75">{formatFileSize(value.size)}</p>
                                    </>
                                ) : (
                                    <p className="text-xs text-white/90 font-medium">Saved Event Banner</p>
                                )}
                            </div>

                            {/* Floating Action Buttons */}
                            {!disabled && (
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setIsAdjustOpen(true)}
                                        className="h-8 gap-1.5 rounded-lg bg-white/95 text-neutral-900 hover:bg-white text-xs font-semibold shadow-md transition-all hover:scale-[1.02]"
                                    >
                                        <Crop className="size-3.5" />
                                        Adjust / Resize
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Bottom Action Bar */}
                    {!disabled && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-muted/30 px-3.5 py-2.5">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Maximize2 className="size-3.5" />
                                <span>Shown in widescreen banner format across EventHub</span>
                            </div>

                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="h-8 gap-1.5 text-xs font-medium"
                                >
                                    <RefreshCw className="size-3.5" />
                                    Choose Different File
                                </Button>

                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setIsAdjustOpen(true)}
                                    className="h-8 gap-1.5 text-xs font-medium"
                                >
                                    <SlidersHorizontal className="size-3.5" />
                                    Adjust & Resize
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Modal Dialog for Adjusting & Resizing the Banner */}
            {isAdjustOpen && previewUrl && (
                <BannerAdjustModal
                    open={isAdjustOpen}
                    onOpenChange={setIsAdjustOpen}
                    imageSrc={previewUrl}
                    sourceFile={value ?? originalFile}
                    onApply={handleApplyAdjusted}
                />
            )}
        </div>
    );
}

interface BannerAdjustModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    imageSrc: string;
    sourceFile: File | null;
    onApply: (file: File) => void;
}

function BannerAdjustModal({
    open,
    onOpenChange,
    imageSrc,
    sourceFile,
    onApply,
}: BannerAdjustModalProps) {
    const [aspectKey, setAspectKey] = useState<AspectRatioKey>('16:9');
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [rotation, setRotation] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [imageLoaded, setImageLoaded] = useState(false);
    const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
    const [viewportSize, setViewportSize] = useState({ width: 640, height: 360 });
    const [isProcessing, setIsProcessing] = useState(false);

    const viewportRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);

    const activeConfig = ASPECT_RATIOS[aspectKey];

    // Measure viewport dynamically
    useEffect(() => {
        if (!viewportRef.current) return;
        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 0 && height > 0) {
                    setViewportSize({ width, height });
                }
            }
        });
        observer.observe(viewportRef.current);
        return () => observer.disconnect();
    }, []);

    // Load Image to get natural dimensions
    useEffect(() => {
        const img = new Image();
        img.onload = () => {
            setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
            setImageLoaded(true);
        };
        img.src = imageSrc;
    }, [imageSrc]);

    // Calculate maximum pan bounds so the image always completely covers the banner viewport
    const calculateBounds = useCallback(
        (currentZoom: number, currentRotation: number) => {
            if (!naturalSize.width || !naturalSize.height || !viewportSize.width) {
                return { maxPanX: 0, maxPanY: 0, baseScale: 1 };
            }

            const isRotated90 = currentRotation % 180 !== 0;
            const effectiveW = isRotated90 ? naturalSize.height : naturalSize.width;
            const effectiveH = isRotated90 ? naturalSize.width : naturalSize.height;

            const scaleX = viewportSize.width / effectiveW;
            const scaleY = viewportSize.height / effectiveH;
            const baseScale = Math.max(scaleX, scaleY);

            const renderedW = effectiveW * baseScale * currentZoom;
            const renderedH = effectiveH * baseScale * currentZoom;

            const maxPanX = Math.max(0, (renderedW - viewportSize.width) / 2);
            const maxPanY = Math.max(0, (renderedH - viewportSize.height) / 2);

            return { maxPanX, maxPanY, baseScale };
        },
        [naturalSize, viewportSize]
    );

    // Pan clamping helper
    const clampPan = useCallback(
        (x: number, y: number, currentZoom: number, currentRotation: number) => {
            const { maxPanX, maxPanY } = calculateBounds(currentZoom, currentRotation);
            return {
                x: Math.max(-maxPanX, Math.min(maxPanX, x)),
                y: Math.max(-maxPanY, Math.min(maxPanY, y)),
            };
        },
        [calculateBounds]
    );

    // Reset settings
    const handleReset = () => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setRotation(0);
    };

    // Quick Alignment presets
    const handleAlign = (alignment: 'center' | 'top' | 'bottom') => {
        const { maxPanY } = calculateBounds(zoom, rotation);
        if (alignment === 'center') {
            setPan((prev) => ({ ...prev, y: 0 }));
        } else if (alignment === 'top') {
            setPan((prev) => ({ ...prev, y: maxPanY }));
        } else if (alignment === 'bottom') {
            setPan((prev) => ({ ...prev, y: -maxPanY }));
        }
    };

    // Rotate 90 degrees
    const handleRotate = () => {
        const nextRotation = (rotation + 90) % 360;
        setRotation(nextRotation);
        setPan((prev) => clampPan(prev.x, prev.y, zoom, nextRotation));
    };

    // Mouse Drag events
    const handleMouseDown = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsDragging(true);
        setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return;
        const newX = e.clientX - dragStart.x;
        const newY = e.clientY - dragStart.y;
        setPan(clampPan(newX, newY, zoom, rotation));
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    // Mouse Wheel zoom
    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        const nextZoom = Math.max(1, Math.min(3, Number((zoom + delta).toFixed(2))));
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev.x, prev.y, nextZoom, rotation));
    };

    // Render adjusted image onto canvas and export as File
    const handleSaveAndApply = async () => {
        if (!imageLoaded || naturalSize.width === 0) return;

        setIsProcessing(true);

        try {
            const canvas = document.createElement('canvas');
            canvas.width = activeConfig.width;
            canvas.height = activeConfig.height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                throw new Error('Canvas 2D context not available');
            }

            // High quality smoothing
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // Scale ratio between dialog viewport and output canvas
            const scaleToCanvas = activeConfig.width / viewportSize.width;

            const { baseScale } = calculateBounds(zoom, rotation);
            const totalScale = baseScale * zoom * scaleToCanvas;

            // Center of canvas
            const canvasCenterX = activeConfig.width / 2 + pan.x * scaleToCanvas;
            const canvasCenterY = activeConfig.height / 2 + pan.y * scaleToCanvas;

            ctx.save();
            ctx.translate(canvasCenterX, canvasCenterY);
            ctx.rotate((rotation * Math.PI) / 180);

            const drawWidth = naturalSize.width * totalScale;
            const drawHeight = naturalSize.height * totalScale;

            const img = new Image();
            img.crossOrigin = 'anonymous';

            await new Promise<void>((resolve, reject) => {
                img.onload = () => resolve();
                img.onerror = () => reject(new Error('Failed to load image for rendering'));
                img.src = imageSrc;
            });

            ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
            ctx.restore();

            // Export to JPEG Blob
            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        toast.error('Failed to export adjusted banner.');
                        setIsProcessing(false);
                        return;
                    }

                    const originalName = sourceFile?.name || 'event-banner.jpg';
                    const baseName = originalName.replace(/\.[^.]+$/, '');
                    const newFileName = `${baseName}-adjusted.jpg`;

                    const finalFile = new File([blob], newFileName, {
                        type: 'image/jpeg',
                        lastModified: Date.now(),
                    });

                    onApply(finalFile);
                    setIsProcessing(false);
                },
                'image/jpeg',
                0.92
            );
        } catch (err) {
            console.error('Error cropping image:', err);
            toast.error('An error occurred while cropping the image.');
            setIsProcessing(false);
        }
    };

    const { baseScale } = calculateBounds(zoom, rotation);
    const isRotated90 = rotation % 180 !== 0;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-h-[90dvh] max-w-[calc(100%-1rem)] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-3xl md:max-w-4xl"
                onMouseUp={handleMouseUp}
            >
                {/* Modal Header */}
                <DialogHeader className="p-5 pb-3 border-b border-border/80 bg-card">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between pr-6">
                        <div>
                            <DialogTitle className="text-lg font-semibold flex items-center gap-2">
                                <Crop className="size-5 text-primary" />
                                Adjust & Resize Banner
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                                Pan and zoom to position your banner. It will export at crisp widescreen resolution.
                            </DialogDescription>
                        </div>

                        {/* Aspect Ratio Presets */}
                        <div className="flex items-center gap-1 mt-2 sm:mt-0 bg-muted/60 p-1 rounded-lg border border-border/60">
                            {(Object.keys(ASPECT_RATIOS) as AspectRatioKey[]).map((key) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => {
                                        setAspectKey(key);
                                        setPan({ x: 0, y: 0 });
                                    }}
                                    className={cn(
                                        'px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer',
                                        aspectKey === key
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    {key}
                                </button>
                            ))}
                        </div>
                    </div>
                </DialogHeader>

                {/* Workspace / Viewport Area */}
                <div className="bg-neutral-950 p-4 sm:p-6 flex flex-col items-center justify-center">
                    <div
                        ref={viewportRef}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onWheel={handleWheel}
                        style={{
                            aspectRatio: activeConfig.ratio,
                        }}
                        className={cn(
                            'relative w-full max-h-[380px] overflow-hidden rounded-xl border border-white/20 select-none shadow-2xl transition-[aspect-ratio] duration-200',
                            isDragging ? 'cursor-grabbing' : 'cursor-grab'
                        )}
                    >
                        {/* The Image inside viewport */}
                        {imageLoaded && (
                            <div
                                className="absolute inset-0 flex items-center justify-center pointer-events-none"
                                style={{
                                    transform: `translate(${pan.x}px, ${pan.y}px)`,
                                }}
                            >
                                <img
                                    ref={imageRef}
                                    src={imageSrc}
                                    alt="Crop target"
                                    draggable={false}
                                    style={{
                                        width: `${naturalSize.width * baseScale * zoom}px`,
                                        height: `${naturalSize.height * baseScale * zoom}px`,
                                        maxWidth: 'none',
                                        transform: `rotate(${rotation}deg)`,
                                        transformOrigin: 'center center',
                                    }}
                                    className="transition-transform duration-75 select-none"
                                />
                            </div>
                        )}

                        {/* Framing Guides Overlay (Rule of Thirds grid) */}
                        <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-25">
                            <div className="border-r border-b border-dashed border-white" />
                            <div className="border-r border-b border-dashed border-white" />
                            <div className="border-b border-dashed border-white" />
                            <div className="border-r border-b border-dashed border-white" />
                            <div className="border-r border-b border-dashed border-white" />
                            <div className="border-b border-dashed border-white" />
                            <div className="border-r border-white" />
                            <div className="border-r border-white" />
                            <div />
                        </div>

                        {/* Drag and Wheel Instruction Badge */}
                        <div className="absolute bottom-2.5 left-2.5 pointer-events-none flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-md shadow-xs">
                            <Move className="size-3" />
                            <span>Drag to reposition • Scroll to zoom</span>
                        </div>

                        {/* Output dimensions indicator */}
                        <div className="absolute top-2.5 right-2.5 pointer-events-none rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-mono text-white/90 backdrop-blur-md">
                            {activeConfig.width} × {activeConfig.height} px
                        </div>
                    </div>
                </div>

                {/* Adjuster Controls Panel */}
                <div className="p-4 sm:p-5 border-t border-border/80 bg-card space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        {/* Zoom Controls */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-medium">
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <ZoomIn className="size-3.5" /> Zoom Scale
                                </span>
                                <span className="font-mono text-foreground">{Math.round(zoom * 100)}%</span>
                            </div>

                            <div className="flex items-center gap-3">
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8 shrink-0 cursor-pointer"
                                    disabled={zoom <= 1}
                                    onClick={() => {
                                        const nextZoom = Math.max(1, Number((zoom - 0.1).toFixed(2)));
                                        setZoom(nextZoom);
                                        setPan((prev) => clampPan(prev.x, prev.y, nextZoom, rotation));
                                    }}
                                >
                                    <ZoomOut className="size-3.5" />
                                </Button>

                                <input
                                    type="range"
                                    min="1"
                                    max="3"
                                    step="0.05"
                                    value={zoom}
                                    onChange={(e) => {
                                        const nextZoom = parseFloat(e.target.value);
                                        setZoom(nextZoom);
                                        setPan((prev) => clampPan(prev.x, prev.y, nextZoom, rotation));
                                    }}
                                    className="w-full accent-primary h-2 bg-muted rounded-lg cursor-pointer"
                                />

                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8 shrink-0 cursor-pointer"
                                    disabled={zoom >= 3}
                                    onClick={() => {
                                        const nextZoom = Math.min(3, Number((zoom + 0.1).toFixed(2)));
                                        setZoom(nextZoom);
                                        setPan((prev) => clampPan(prev.x, prev.y, nextZoom, rotation));
                                    }}
                                >
                                    <ZoomIn className="size-3.5" />
                                </Button>
                            </div>
                        </div>

                        {/* Framing & Rotation Quick Actions */}
                        <div className="space-y-1.5">
                            <span className="text-xs font-medium text-muted-foreground">Quick Alignment & Framing</span>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleAlign('top')}
                                    className="h-8 text-xs cursor-pointer"
                                >
                                    Top Focus
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleAlign('center')}
                                    className="h-8 text-xs cursor-pointer"
                                >
                                    Center
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleAlign('bottom')}
                                    className="h-8 text-xs cursor-pointer"
                                >
                                    Bottom Focus
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleRotate}
                                    className="h-8 text-xs gap-1 cursor-pointer"
                                    title="Rotate 90 degrees"
                                >
                                    <RotateCw className="size-3" />
                                    Rotate
                                </Button>

                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleReset}
                                    className="h-8 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                    Reset
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Modal Footer */}
                <DialogFooter className="p-4 sm:p-5 border-t border-border/80 bg-muted/20 flex sm:justify-between items-center gap-2">
                    <p className="text-xs text-muted-foreground hidden sm:block">
                        High-quality JPEG output • Aspect ratio: {activeConfig.label}
                    </p>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isProcessing}
                            className="cursor-pointer"
                        >
                            Cancel
                        </Button>

                        <Button
                            type="button"
                            onClick={handleSaveAndApply}
                            disabled={isProcessing}
                            className="gap-2 cursor-pointer min-w-[130px]"
                        >
                            {isProcessing ? (
                                <>
                                    <RefreshCw className="size-4 animate-spin" />
                                    Applying...
                                </>
                            ) : (
                                <>
                                    <Check className="size-4" />
                                    Apply & Save
                                </>
                            )}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
