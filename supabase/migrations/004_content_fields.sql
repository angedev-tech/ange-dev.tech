-- ============================================================
-- ange-dev.tech — Migration 004
-- Additive content fields for projects, certificates and gallery
-- Safe for existing rows: no table or row is recreated or deleted.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- Projects: category, public URL and technology tags
-- Existing projects receive an empty technologies array.
-- ------------------------------------------------------------
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS project_url text,
  ADD COLUMN IF NOT EXISTS technologies text[] NOT NULL DEFAULT ARRAY[]::text[];

-- ------------------------------------------------------------
-- Certificates: classification and detailed description
-- Existing certificates remain valid; new fields are optional.
-- ------------------------------------------------------------
ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS certificate_type text,
  ADD COLUMN IF NOT EXISTS description text;

-- ------------------------------------------------------------
-- Gallery: distinguish images from videos.
-- Existing rows are classified as images by default.
-- video_url can contain an approved external or Storage URL.
-- ------------------------------------------------------------
ALTER TABLE public.gallery
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image',
  ADD COLUMN IF NOT EXISTS video_url text;

-- Limit media_type to the two supported values. Check for the
-- constraint first so that this migration can be safely retried.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'gallery_media_type_check'
      AND conrelid = 'public.gallery'::regclass
  ) THEN
    ALTER TABLE public.gallery
      ADD CONSTRAINT gallery_media_type_check
      CHECK (media_type IN ('image', 'video'));
  END IF;
END;
$$;

COMMENT ON COLUMN public.projects.category IS
  'Project category used by public portfolio filters.';
COMMENT ON COLUMN public.projects.project_url IS
  'Public URL of the deployed project or its presentation.';
COMMENT ON COLUMN public.projects.technologies IS
  'Technology tags associated with the project.';
COMMENT ON COLUMN public.certificates.certificate_type IS
  'Certificate classification, for example diploma or attestation.';
COMMENT ON COLUMN public.certificates.description IS
  'Detailed public description of the certificate.';
COMMENT ON COLUMN public.gallery.media_type IS
  'Gallery media kind: image or video.';
COMMENT ON COLUMN public.gallery.video_url IS
  'Video URL; used when media_type is video.';

COMMIT;
