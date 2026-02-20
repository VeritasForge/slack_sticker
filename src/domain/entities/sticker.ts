import type { StickerName } from '../value-objects/sticker-name';

interface CreateStickerProps {
  name: StickerName;
  filePath: string;
  mimeType: string;
  fileSize: number;
  createdBy: string;
}

interface ReconstituteStickerProps extends CreateStickerProps {
  id: number;
  slackFileId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Sticker {
  public readonly id?: number;
  private _name: StickerName;
  public readonly filePath: string;
  private _slackFileId: string | null;
  public readonly mimeType: string;
  public readonly fileSize: number;
  public readonly createdBy: string;
  public readonly createdAt?: Date;
  public readonly updatedAt?: Date;

  private constructor(
    props: CreateStickerProps & { id?: number; slackFileId?: string | null; createdAt?: Date; updatedAt?: Date },
  ) {
    this.id = props.id;
    this._name = props.name;
    this.filePath = props.filePath;
    this._slackFileId = props.slackFileId ?? null;
    this.mimeType = props.mimeType;
    this.fileSize = props.fileSize;
    this.createdBy = props.createdBy;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(props: CreateStickerProps): Sticker {
    return new Sticker(props);
  }

  static reconstitute(props: ReconstituteStickerProps): Sticker {
    return new Sticker(props);
  }

  get name(): StickerName {
    return this._name;
  }

  get slackFileId(): string | null {
    return this._slackFileId;
  }

  updateName(newName: StickerName): void {
    this._name = newName;
  }

  cacheSlackFileId(fileId: string): void {
    this._slackFileId = fileId;
  }

  hasSlackFileId(): boolean {
    return this._slackFileId !== null;
  }
}
