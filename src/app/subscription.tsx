import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { showAlert } from '@/utils/dialog';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useSubscription } from '@/hooks/use-queries';
import { PLAN_PRICING, limitsFor, type Plan } from '@/infrastructure/entitlements';
import { radius, space, typography, useTheme } from '@/theme';
import { Button, ScreenHeader, Card, Badge } from '@/components/ui';

export default function SubscriptionScreen() {
  const userId = useAuthStore((state) => state.userId);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { data: subscription, isError } = useSubscription(userId);
  const currentPlan = (subscription?.plan ?? 'free') as Plan;

  const choose = (plan: Plan) => {
    if (plan === currentPlan) return;
    showAlert(
      'Paiement non configuré',
      `Le changement vers ${plan === 'free' ? 'GRATUIT' : plan === 'pro' ? 'PRO' : 'PREMIUM'} nécessite le service de paiement de la plateforme. Aucun abonnement ni droit n’a été modifié. Configure StoreKit/Play Billing ou RevenueCat côté serveur pour activer ce parcours réel.`,
      [{ text: 'Compris' }],
    );
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top, backgroundColor: colors.background }]}>
      <ScreenHeader title="Abonnement" subtitle="Trois offres, des droits vérifiés côté serveur" />
      <ScrollView contentContainerStyle={styles.container}>
        {isError ? <Card><Text style={[styles.error, { color: colors.error }]}>Impossible de charger l’abonnement actuel. Aucun droit n’a été modifié.</Text></Card> : null}
        <Card style={styles.currentCard}>
          <Text style={[styles.currentLabel, { color: colors.textSecondary }]}>Offre actuelle</Text>
          <View style={styles.currentRow}>
            <Text style={[styles.currentPlan, { color: colors.primary }]}>{currentPlan === 'free' ? 'GRATUIT' : currentPlan.toUpperCase()}</Text>
            <Badge label="Active" tone="success" />
          </View>
          <Text style={[styles.limits, { color: colors.textSecondary }]}>
            Parcours actifs : {limitsFor(currentPlan).maxActivePaths} · Génération IA : {limitsFor(currentPlan).aiGenerationPerDay}/jour · Historique : {limitsFor(currentPlan).historyDays >= 365 ? 'complet' : `${limitsFor(currentPlan).historyDays} jours`}
          </Text>
        </Card>

        {PLAN_PRICING.map((tier) => {
          const isCurrent = tier.plan === currentPlan;
          return (
            <Card key={tier.plan} style={[styles.tierCard, isCurrent && { borderColor: colors.primary }]}>
              <View style={styles.tierRow}>
                <Text style={[styles.tierName, { color: colors.textPrimary }]}>{tier.label}</Text>
                <Text style={[styles.tierPrice, { color: colors.primary }]}>{tier.priceEur === 0 ? '0 €/mois' : `${tier.priceEur.toFixed(2).replace('.', ',')} €/mois`}</Text>
              </View>
              {tier.features.map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <Check size={16} color={colors.success} />
                  <Text style={[styles.featureText, { color: colors.textSecondary }]}>{feature}</Text>
                </View>
              ))}
              {isCurrent ? (
                <Text style={[styles.currentNote, { color: colors.textTertiary }]}>Offre actuelle</Text>
              ) : (
                <Button
                  title={tier.plan === 'free' ? 'Revenir au GRATUIT' : `Choisir ${tier.label}`}
                  variant={tier.plan === 'premium' ? 'primary' : 'secondary'}
                  onPress={() => choose(tier.plan)}
                  style={{ marginTop: space.lg }}
                />
              )}
            </Card>
          );
        })}

        <Text style={[styles.legal, { color: colors.textTertiary }]}>
          Les paiements ne sont jamais simulés. La confirmation du fournisseur est indispensable avant toute activation.
          Les utilisateurs mineurs doivent obtenir le consentement d’un parent.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: space.xl, gap: space.lg, paddingBottom: space.xxxl * 2 },
  currentCard: { gap: space.sm, borderRadius: radius.card },
  currentLabel: { ...typography.caption },
  currentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  currentPlan: { ...typography.h2, fontWeight: '700' },
  limits: { ...typography.small },
  tierCard: { gap: space.sm, borderRadius: radius.card },
  tierRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md, gap: space.md },
  tierName: { ...typography.h2 },
  tierPrice: { ...typography.bodyMedium, fontWeight: '700' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  featureText: { ...typography.small, flex: 1 },
  currentNote: { ...typography.caption, marginTop: space.lg },
  legal: { ...typography.caption, textAlign: 'center' },
  error: { ...typography.small },
});
