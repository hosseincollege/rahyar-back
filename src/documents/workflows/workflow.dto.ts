import { IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateWorkflowInstanceDto {
  @IsString() @MinLength(1) @MaxLength(80) processKey!: string;
  @IsString() @MinLength(2) @MaxLength(240) title!: string;
  @IsString() @MinLength(2) @MaxLength(80) province!: string;
  @IsObject() assignments!: Record<string, string>;
  @IsObject() payload!: Record<string, unknown>;
}

export class WorkflowActionDto {
  @IsString() @MinLength(1) @MaxLength(80)
  action!: string;

  @IsOptional() @IsString() @MaxLength(2000) note?: string;
  @IsOptional() @IsString() @MaxLength(120) transferReference?: string;
  @IsOptional() @IsObject() payload?: Record<string, unknown>;
}
