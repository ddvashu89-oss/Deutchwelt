-- Allow old teacher resources that use an external URL to live in DriveAsset.
ALTER TABLE `DriveAsset`
  MODIFY `driveFileId` VARCHAR(191) NULL,
  ADD COLUMN `externalUrl` TEXT NULL;
