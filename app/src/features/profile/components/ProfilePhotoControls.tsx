import { useRef } from "react";
import { useProfilePhoto } from "../hooks";
import { PHOTO_HINT } from "../utils";

const linkButtonClass = "text-caption font-semibold text-primary hover:underline disabled:opacity-60 disabled:no-underline";

/**
 * Upload / Change photo and Remove, under the name on the profile banner. The photo is
 * optional and saves as soon as it's picked (no admin approval, unlike profile details).
 */
export default function ProfilePhotoControls({ hasPhoto }: { hasPhoto: boolean }) {
  const photo = useProfilePhoto();
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={photo.busy !== null} className={linkButtonClass}>
          {photo.busy === "uploading" ? "Uploading…" : hasPhoto ? "Change photo" : "Upload photo"}
        </button>
        {hasPhoto && (
          <button type="button" onClick={photo.remove} disabled={photo.busy !== null} className={linkButtonClass}>
            {photo.busy === "removing" ? "Removing…" : "Remove photo"}
          </button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Picking the same file again should still fire a change
          e.target.value = "";
          if (file) photo.upload(file);
        }}
      />
      {photo.error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {photo.error}
        </p>
      ) : (
        <p className="mt-0.5 text-2xs text-subtle">{PHOTO_HINT}</p>
      )}
    </div>
  );
}
