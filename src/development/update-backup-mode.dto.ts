import { IsIn } from 'class-validator';

export class UpdateBackupModeDto {
  @IsIn(['automatic', 'manual'])
  mode!: 'automatic' | 'manual';
}
