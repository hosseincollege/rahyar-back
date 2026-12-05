import * as bcrypt from 'bcrypt';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { TestDataContext, TestDataCounts } from './context';

const provinces = [
  ['isfahan', 'اصفهان', 'ESF'],
  ['tehran', 'تهران', 'THR'],
  ['east-azerbaijan', 'آذربایجان شرقی', 'AZE'],
  ['west-azerbaijan', 'آذربایجان غربی', 'AZW'],
  ['ardabil', 'اردبیل', 'ARD'],
  ['alborz', 'البرز', 'ALB'],
  ['ilam', 'ایلام', 'ILA'],
  ['bushehr', 'بوشهر', 'BUS'],
  ['charmahal-bakhtiari', 'چهارمحال و بختیاری', 'CHB'],
  ['south-khorasan', 'خراسان جنوبی', 'KHS'],
  ['razavi-khorasan', 'خراسان رضوی', 'KHR'],
  ['north-khorasan', 'خراسان شمالی', 'KHN'],
  ['khuzestan', 'خوزستان', 'KHZ'],
  ['zanjan', 'زنجان', 'ZAN'],
  ['semnan', 'سمنان', 'SEM'],
  ['sistan-baluchestan', 'سیستان و بلوچستان', 'SIB'],
  ['fars', 'فارس', 'FAR'],
  ['qazvin', 'قزوین', 'QAZ'],
  ['qom', 'قم', 'QOM'],
  ['kurdistan', 'کردستان', 'KOR'],
  ['kerman', 'کرمان', 'KER'],
  ['kermanshah', 'کرمانشاه', 'KSH'],
  ['kohgiluyeh-boyerahmad', 'کهگیلویه و بویراحمد', 'KOB'],
  ['golestan', 'گلستان', 'GOL'],
  ['gilan', 'گیلان', 'GIL'],
  ['lorestan', 'لرستان', 'LOR'],
  ['mazandaran', 'مازندران', 'MAZ'],
  ['markazi', 'مرکزی', 'MRK'],
  ['hormozgan', 'هرمزگان', 'HOR'],
  ['hamadan', 'همدان', 'HAM'],
  ['yazd', 'یزد', 'YAZ'],
] as const;

const isfahanAccounts = [
  { username: 'h.mehzadimanesh', firstName: 'حسین', lastName: 'مهزادی منش' },
  { username: 'k.beiranvand', previousUsername: 'K_beiranvand', email: 'k_beiranvand@test.rahyar.local', password: 'k.beiranvand', firstName: 'کیانوش', lastName: 'بیرانوند' },
  { username: 'a.changani', firstName: 'علی', lastName: 'چنگانی' },
] as const;

export async function seedSettings(
  ctx: TestDataContext,
): Promise<TestDataCounts> {
  await ctx.db.organization.update({
    where: { id: ctx.organizationId },
    data: { name: 'های وب' },
  });

  let isfahanBranchId: string | null = null;
  for (const [provinceId, name] of provinces) {
    const branchCode = `DEMO-PROVINCE-${provinceId.toUpperCase()}`;
    const branch = await ctx.db.branch.upsert({
      where: {
        organizationId_code: {
          organizationId: ctx.organizationId,
          code: branchCode,
        },
      },
      create: {
        organizationId: ctx.organizationId,
        code: branchCode,
        name,
        address: name,
        isMain: provinceId === 'tehran',
      },
      update: {},
      select: { id: true },
    });
    if (provinceId === 'isfahan') isfahanBranchId = branch.id;
  }
  if (!isfahanBranchId) {
    throw new NotFoundException('شعبهٔ استان اصفهان پیدا نشد.');
  }

  const superAdminRole = await ctx.db.role.findFirst({
    where: {
      organizationId: ctx.organizationId,
      key: 'SUPER_ADMIN',
      isSystemRole: true,
    },
    select: { id: true },
  });
  if (!superAdminRole) {
    throw new NotFoundException('نقش سیستمی مدیر ارشد سازمان پیدا نشد.');
  }

  for (const account of isfahanAccounts) {
    const email = 'email' in account ? account.email : `${account.username.toLowerCase()}@test.rahyar.local`;
    const existing = await ctx.db.user.findUnique({
      where: { username: account.username },
    }) ?? ('previousUsername' in account
      ? await ctx.db.user.findUnique({ where: { username: account.previousUsername } })
      : null);
    if (existing && existing.email !== email) {
      throw new ConflictException(
        `Cannot create Isfahan account ${account.username}: the username is already in use.`,
      );
    }

    const user = existing
      ? await ctx.db.user.update({
          where: { id: existing.id },
          data: {
            username: account.username,
            email,
            firstName: account.firstName,
            lastName: account.lastName,
            status: 'ACTIVE',
            ...('password' in account ? { passwordHash: await bcrypt.hash(account.password, 12) } : {}),
          },
        })
      : await ctx.db.user.create({
          data: {
            username: account.username,
            email,
            firstName: account.firstName,
            lastName: account.lastName,
            passwordHash: await bcrypt.hash('password' in account ? account.password : account.username, 12),
            status: 'ACTIVE',
          },
        });

    const membership = await ctx.db.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: ctx.organizationId,
          userId: user.id,
        },
      },
      create: {
        organizationId: ctx.organizationId,
        userId: user.id,
        status: 'ACTIVE',
        branchId: isfahanBranchId,
        rahcomProvince: 'isfahan',
        rahcomSelectedProvince: 'isfahan',
      },
      update: {
        status: 'ACTIVE',
        branchId: isfahanBranchId,
        rahcomProvince: 'isfahan',
        rahcomSelectedProvince: 'isfahan',
      },
      select: { id: true },
    });

    await ctx.db.memberRole.upsert({
      where: {
        memberId_roleId: {
          memberId: membership.id,
          roleId: superAdminRole.id,
        },
      },
      create: { memberId: membership.id, roleId: superAdminRole.id },
      update: {},
    });
  }

  return { branches: provinces.length, provinceAccounts: isfahanAccounts.length };
}
