/**
 * S3 / MinIO Helper
 * 
 * Handles pre-signed URL generation for client-side uploads
 */

import * as Minio from 'minio';

const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minio',
  secretKey: process.env.MINIO_SECRET_KEY || 'minio_dev_password',
});

const BUCKET_NAME = process.env.MINIO_BUCKET || 'product-images';

/**
 * Ensure bucket exists
 */
export async function ensureBucket() {
  const exists = await minioClient.bucketExists(BUCKET_NAME);
  if (!exists) {
    await minioClient.makeBucket(BUCKET_NAME);
    // Set policy to allow public read
    const policy = {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${BUCKET_NAME}/*`],
        },
      ],
    };
    await minioClient.setBucketPolicy(BUCKET_NAME, JSON.stringify(policy));
  }
}

/**
 * Generate a pre-signed URL for uploading a file
 * 
 * @param objectName - Name of the object (file)
 * @param expiry - Expiry in seconds (default 1 hour)
 * @returns Pre-signed URL
 */
export async function getPresignedUploadUrl(objectName: string, expiry = 3600): Promise<string> {
  return minioClient.presignedPutObject(BUCKET_NAME, objectName, expiry);
}

/**
 * Get public URL for an object
 * 
 * @param objectName - Name of the object
 * @returns Public URL
 */
export function getPublicUrl(objectName: string): string {
  const protocol = process.env.MINIO_USE_SSL === 'true' ? 'https' : 'http';
  const host = process.env.MINIO_ENDPOINT || 'localhost';
  const port = process.env.MINIO_PORT || '9000';
  return `${protocol}://${host}:${port}/${BUCKET_NAME}/${objectName}`;
}
