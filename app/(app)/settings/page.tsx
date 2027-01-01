import { CircleUser, Shield } from 'lucide-react';
import { AdvancedOnly } from '@/components/shared/advanced-provider';
import { AdvancedSwitch } from '@/components/settings/advanced-switch';
import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { SettingsClient } from '@/components/settings/settings-client';
import { ProfileSection } from '@/components/settings/profile-section';
import { ImportSection } from '@/components/settings/import-section';
import { cardioDistanceUnit } from '@/lib/cardio';
import { GymProfilesSection } from '@/components/settings/gym-profiles-section';
import { McpSection } from '@/components/settings/mcp-section';
import { parseStoredMcpScopes } from '@/lib/mcp/scopes';
import { LogoutButton } from '@/components/auth/logout-button';
import { BackupSection } from '@/components/settings/backup-section';
import { PlateFallbackSection } from '@/components/settings/plate-fallback-section';
import { Fold, Page, PageTitle, Rows } from '@/components/shared/headings';
import { GYMCOACH_MCP_GRANTABLE_SCOPES } from '@/lib/mcp/server';

export default async function SettingsPage() {
  const headings = await getTranslations('headings');
  const food = await getTranslations('food');
  const auth = await requireSession();
  const [user, gyms, exercises, mcpTokens] = await Promise.all([
    db.user.findUnique({
      where: { id: auth.userId },
      select: {
        displayName: true,
        bodyweight: true,
        sex: true,
        heightCm: true,
        goal: true,
        weeklyFrequency: true,
        unit: true,
        distanceUnit: true,
        effortScale: true,
        activeGymId: true,
      },
    }),
    db.gym.findMany({
      where: { userId: auth.userId },
      orderBy: { name: 'asc' },
      include: { exerciseConfigs: true },
    }),
    db.exercise.findMany({
      where: { userId: auth.userId },
      orderBy: { name: 'asc' },
    }),
    db.mcpAccessToken.findMany({
      where: { userId: auth.userId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        tokenPrefix: true,
        scopes: true,
        createdAt: true,
        lastUsedAt: true,
      },
    }),
  ]);

  return (
    <Page>
      <PageTitle title={headings('settings')} />
      <Rows>
        <ProfileSection
          initial={{
            displayName: user?.displayName ?? null,
            bodyweight: user?.bodyweight ?? null,
            sex: user?.sex ?? null,
            heightCm: user?.heightCm ?? null,
            goal: user?.goal ?? null,
            weeklyFrequency: user?.weeklyFrequency ?? null,
            unit: user?.unit ?? 'KG',
            distanceUnit: user?.distanceUnit ?? null,
            effortScale: user?.effortScale ?? 'RIR',
          }}
        />
        <SettingsClient />
        <AdvancedOnly>
          <GymProfilesSection
            initialGyms={gyms}
            activeGymId={user?.activeGymId ?? null}
            exercises={exercises}
          />
          <PlateFallbackSection />
          <ImportSection distanceUnit={cardioDistanceUnit(user)} />
        </AdvancedOnly>
        <BackupSection />
        <AdvancedOnly>
          <McpSection
            grantableScopes={GYMCOACH_MCP_GRANTABLE_SCOPES}
            initialTokens={mcpTokens.map((token) => ({
              ...token,
              scopes: parseStoredMcpScopes(token.scopes),
              createdAt: token.createdAt.toISOString(),
              lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
            }))}
          />
        </AdvancedOnly>
        <AdvancedSwitch />
        <Fold icon={Shield} title={headings('privacy')}>
          <p>{food('privacy')}</p>
        </Fold>
        <Fold icon={CircleUser} title={headings('account')}>
          <p className="break-all">{auth.email}</p>
          <LogoutButton />
        </Fold>
      </Rows>
    </Page>
  );
}
