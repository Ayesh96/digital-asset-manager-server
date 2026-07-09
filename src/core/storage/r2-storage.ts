import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import fs from 'fs';
import { config } from '../../config';

class R2Storage {
  private client: S3Client | null = null;
  private assetBucket: string;
  private publicBucket: string;
  private publicUrl: string;

  constructor() {
    if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: config.r2.endpoint,
        credentials: {
          accessKeyId: config.r2.accessKeyId,
          secretAccessKey: config.r2.secretAccessKey,
        },
      });
    }
    this.assetBucket = config.r2.assetBucket || '';
    this.publicBucket = config.r2.publicBucket || this.assetBucket;
    this.publicUrl = config.r2.publicUrl || '';
  }

  async uploadFile(filePath: string, key: string, contentType: string, isPublic: boolean = false): Promise<string> {
    if (!this.client) {
      throw new Error('R2 Client not initialized. Check your environment variables.');
    }

    const bucket = isPublic ? this.publicBucket : this.assetBucket;
    const fileStream = fs.createReadStream(filePath);
    const upload = new Upload({
      client: this.client,
      params: {
        Bucket: bucket,
        Key: key,
        Body: fileStream,
        ContentType: contentType,
      },
    });

    await upload.done();

    return key;
  }

  async uploadBuffer(buffer: Buffer, key: string, contentType: string, isPublic: boolean = false): Promise<string> {
    if (!this.client) {
      throw new Error('R2 Client not initialized. Check your environment variables.');
    }

    const bucket = isPublic ? this.publicBucket : this.assetBucket;
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await this.client.send(command);

    return key;
  }

  async deleteFile(key: string, isPublic?: boolean): Promise<void> {
    if (!this.client) return;

    // If isPublic is not provided, try to guess if it's a public URL
    const isUrl = key.startsWith('http');
    const determinedIsPublic = isPublic ?? isUrl;
    const bucket = determinedIsPublic ? this.publicBucket : this.assetBucket;

    // If key is a full URL, extract the path
    const path = isUrl ? new URL(key).pathname.substring(1) : key;

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: path,
    });

    await this.client.send(command).catch(err => {
      console.error(`Failed to delete file from R2 (${bucket}/${path}):`, err);
    });
  }

  async deleteDirectory(prefix: string, isPublic?: boolean): Promise<void> {
    if (!this.client || !prefix) return;

    const bucket = isPublic ? this.publicBucket : this.assetBucket;
    // Normalize prefix to ensure it doesn't start with / but ends with / if not a single file
    const normalizedPrefix = prefix.replace(/^\//, '');

    try {
      let continuationToken: string | undefined;
      do {
        const listCommand = new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: normalizedPrefix,
          ContinuationToken: continuationToken,
        });

        const listResponse = await this.client.send(listCommand);
        if (listResponse.Contents && listResponse.Contents.length > 0) {
          const deleteCommand = new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: listResponse.Contents.map(obj => ({ Key: obj.Key })),
              Quiet: true,
            },
          });
          await this.client.send(deleteCommand);
        }

        continuationToken = listResponse.NextContinuationToken;
      } while (continuationToken);
    } catch (err) {
      console.error(`Failed to delete directory from R2 (${bucket}/${normalizedPrefix}):`, err);
    }
  }

  getClient(): S3Client | null {
    return this.client;
  }
}

export const r2Storage = new R2Storage();
