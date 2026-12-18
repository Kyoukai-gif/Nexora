import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useSubscription } from '@/hooks/use-queries';
import { PLAN_PRICING, limitsFor, type Plan } from '@/infrastructure/entitlements';
import { colors, typography, radius, space } from '@/theme';
import { Button, ScreenHeader, Card } from '@/components/ui';

export default function SubscriptionScreen() {
  const userId = useAuthStore((s) => s.userId);
  const insets = useSafeAreaInsets();
  const { data: subscription } = useSubscription(userId);
  const currentPlan = (subscription?.plan ?? 'free') as Plan;

  const choose = (plan: Plan) => {
    if (plan === currentPlan) return;
    Alert.alert(
      'Achat intégré requis',
      "Les abonnements Plus et Premium sont souscrits via l'App Store / Google Play (RevenueCat). " +
        'Aucun abonnement ne sera activé sans validation du fournisseur de paiement. ' +
        'Un consentement parental est requis pour les mineurs.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Ouvrir la boutique',
          onPress: () => {
            void Linking.openURL(
              'https://apps.apple.com/', // pointera vers la fiche app après publication
            );
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <ScreenHeader title="Abonnement" subtitle="Tarifs et limites configurés côté serveur" />
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <Text style={styles.currentLabel}>Plan actuel</Text>
          <Text style={styles.currentPlan}>{currentPlan.toUpperCase()}</Text>
          <Text style={styles.limits}>
            Parcours actifs : {limitsFor(currentPlan).maxActivePaths} · Génération IA : {limitsFor(currentPlan).aiGenerationPerDay}/jour ·
            Historique : {limitsFor(currentPlan).historyDays >= 365 ? 'complet' : `${limitsFor(currentPlan).historyDays} jours`}
          </Text>
        </Card>

        {PLAN_PRICING.map((tier) => {
          const isCurrent = tier.plan === currentPlan;
          return (
            <Card key={tier.plan} style={isCurrent ? styles.currentCard : undefined}>
              <View style={styles.tierRow}>
                <Text style={styles.tierName}>{tier.label}</Text>
                <Text style={styles.tierPrice}>
                  {tier.priceEur === 0 ? 'Gratuit' : `${tier.priceEur.toFixed(2).replace('.', ',')} €/mois`}
                </Text>
              </View>
              {tier.features.map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <Check size={16} color={colors.success} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
              {!isCurrent && tier.plan !== 'free' ? (
                <Button
                  title={`Passer à ${tier.label}`}
                  onPress={() => choose(tier.plan)}
                  style={{ marginTop: space.lg }}
                />
              ) : isCurrent ? (
                <Text style={styles.currentNote}>Plan actuel</Text>
              ) : null}
            </Card>
          );
        })}

        <Text style={styles.legal}>
          Paiement débité via votre compte App Store / Google Play, renouvellement automatique annulable à tout moment.
          Les mineurs doivent obtenir le consentement d'un parent avant tout achat.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: space.xl, gap: space.lg, paddingBottom: space.xxxl * 2 },
  currentLabel: { ...typography.caption, color: colors.textSecondary },
  currentPlan: { ...typography.h2, color: colors.primary },
  limits: { ...typography.small, color: colors.textSecondary, marginTop: space.sm },
  currentCard: { borderColor: colors.primary },
  tierRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  tierName: { ...typography.h2, color: colors.textPrimary },
  tierPrice: { ...typography.bodyMedium, color: colors.primary, fontWeight: '700' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  featureText: { ...typography.small, color: colors.textSecondary, flex: 1 },
  currentNote: { ...typography.caption, color: colors.textTertiary, marginTop: space.lg },
  legal: { ...typography.caption, color: colors.textTertiary, textAlign: 'center' },
});
