import { useForm } from '@inertiajs/react';
import { Camera, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';

interface AvatarUploadProps {
    currentAvatar: string | null;
    fallback: string;
    uploadUrl: string;
    deleteUrl: string;
    avatarType?: string | null;
    className?: string;
}

export default function AvatarUpload({
    currentAvatar,
    fallback,
    uploadUrl,
    deleteUrl,
    avatarType = 'google',
    className,
}: AvatarUploadProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState<string | null>(null);

    const { setData, post, processing: uploading, clearErrors } = useForm({
        avatar: null as File | null,
    });

    const { delete: destroyAvatar, processing: deleting } = useForm();

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setPreview(URL.createObjectURL(file));
        setData('avatar', file);
    };

    const handleUpload = () => {
        if (!preview) return;

        post(uploadUrl, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setPreview(null);
                clearErrors();
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
            onError: () => {
                setPreview(null);
            },
        });
    };

    const handleDelete = () => {
        destroyAvatar(deleteUrl, {
            preserveScroll: true,
            onSuccess: () => {
                setPreview(null);
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
        });
    };

    const handleCancel = () => {
        setPreview(null);
        clearErrors();
        setData('avatar', null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const displayAvatar = preview ?? currentAvatar;
    const isUploading = uploading || deleting;

    return (
        <div className={`relative ${className ?? ''}`}>
            <Avatar className="h-full w-full">
                <AvatarImage
                    src={displayAvatar ?? undefined}
                    referrerPolicy="no-referrer"
                />
                <AvatarFallback className="text-3xl font-bold">
                    {fallback}
                </AvatarFallback>
            </Avatar>

            {/* Camera button overlay */}
            <Button
                size="icon"
                variant="secondary"
                className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full shadow-lg border border-border"
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
            >
                {isUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                    <Camera className="h-4 w-4" />
                )}
            </Button>

            {/* Hidden file input */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
            />

            {/* Preview actions */}
            {preview && (
                <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-2">
                    <Button
                        size="sm"
                        type="button"
                        disabled={uploading}
                        onClick={handleUpload}
                        className="h-7 text-xs rounded-lg shadow-md"
                    >
                        {uploading ? 'Uploading...' : 'Save'}
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        disabled={uploading}
                        onClick={handleCancel}
                        className="h-7 text-xs rounded-lg"
                    >
                        <X className="h-3 w-3" />
                    </Button>
                </div>
            )}

            {/* Remove button for uploaded avatars (only when no preview) */}
            {avatarType === 'uploaded' && currentAvatar && !preview && (
                <Button
                    size="icon"
                    variant="destructive"
                    className="absolute -bottom-2 -left-2 h-6 w-6 rounded-full shadow-lg text-xs"
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    title="Remove profile picture"
                >
                    {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                </Button>
            )}
        </div>
    );
}
