import React from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Settings } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import * as notificationsService from '@/services/notifications';
import type { AppNotification } from '@/services/notifications';
import { toAppError } from '@/core/errors';
import { radius, space, typography, useTheme } from '@/theme';
import { Badge, Card, EmptyState, ErrorBanner, ScreenHeader, SkeletonList } from '@/components/ui';

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const userId = useAuthStore((state) => state.userId);
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => notificationsService.listNotifications(userId!),
    enabled: !!userId,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => notificationsService.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', userId] }),
  });
  const [error, setError] = React.useState<string | null>(null);

  const openNotification = async (notification: AppNotification) => {
    setError(null);
    try {
      if (!notification.readAt) await markRead.mutateAsync(notification.id);
      if (notification.entityType === 'path' && notification.entityId) router.push(`/path/${notification.entityId}`);
      if (notification.entityType === 'activity' && notification.entityId) router.push(`/activity/${notification.entityId}`);
      if (notification.entityType === 'subject' && notification.entityId) router.push(`/subject/${notification.entityId}`);
    } catch (cause) {
      setError(toAppError(cause).userMessage);
    }
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Notifications"
        subtitle="Tes actualités Novia, sans notification artificielle"
        right={<Pressable onPress={() => router.push('/settings')} accessibilityLabel="Ouvrir les paramètres"><Settings size={22} color={colors.textSecondary} /></Pressable>}
      />
      {error ? <View style={styles.error}><ErrorBanner message={error} onDismiss={() => setError(null)} /></View> : null}
      {notifications.isLoading ? (
        <View style={styles.body}><SkeletonList rows={4} /></View>
      ) : notifications.isError ? (
        <View style={styles.body}>
          <EmptyState title="Notifications indisponibles" description="Vérifie la configuration du service de données puis réessaie." actionLabel="Réessayer" onAction={() => void notifications.refetch()} />
        </View>
      ) : (notifications.data ?? []).length === 0 ? (
        <View style={styles.body}>
          <EmptyState
            icon={<Bell size={26} color={colors.primary} />}
            title="Aucune notification"
            description="Les nouvelles de tes parcours et de tes révisions apparaîtront ici."
            actionLabel="Gérer les notifications"
            onAction={() => router.push('/settings')}
          />
        </View>
      ) : (
        <FlatList
          data={notifications.data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable onPress={() => void openNotification(item)} accessibilityRole="button" accessibilityLabel={item.title}>
              <Card style={[styles.notificationCard, !item.readAt && { borderColor: colors.primary }]}>
                <View style={styles.notificationRow}>
                  <View style={styles.notificationText}>
                    <Text style={[styles.notificationTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                    <Text style={[styles.notificationBody, { color: colors.textSecondary }]}>{item.body}</Text>
                    <Text style={[styles.notificationDate, { color: colors.textTertiary }]}>{new Date(item.createdAt).toLocaleString('fr-FR')}</Text>
                  </View>
                  {!item.readAt ? <Badge label="Non lue" tone="primary" /> : null}
                </View>
              </Card>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { padding: space.xl },
  error: { paddingHorizontal: space.xl },
  list: { padding: space.xl, gap: space.md },
  notificationCard: { borderRadius: radius.card },
  notificationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  notificationText: { flex: 1, gap: space.xs },
  notificationTitle: { ...typography.bodyMedium, fontWeight: '600' },
  notificationBody: { ...typography.small },
  notificationDate: { ...typography.micro },
});
