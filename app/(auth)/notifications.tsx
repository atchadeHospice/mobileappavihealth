import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import {
  Bell,
  Settings,
  Info,
  ChevronLeft,
} from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { useLocalUser } from '@/hooks/useLocalUser';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NotificationsScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    if (localUser) {
      loadNotifications(localUser.userId);
    }
  }, [localUser]);

  const loadNotifications = async (userId: string) => {
    try {
      const res = await db.getAllAsync('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC', [userId]);
      setNotifications(res);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Centre d'Activités</Text>
        <TouchableOpacity style={styles.settingsBtn}>
          <Settings size={20} color="#64748B" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>DERNIÈRES ALERTES & NOTIFICATIONS</Text>
        </View>

        {notifications.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBox}>
              <Bell size={48} color="#CBD5E1" />
            </View>
            <Text style={styles.emptyTitle}>Vous êtes à jour !</Text>
            <Text style={styles.emptyDesc}>Aucune nouvelle notification pour le moment. Nous vous alerterons en cas d'imprévu.</Text>
          </View>
        ) : (
          <>
            {notifications.map(notif => (
              <NotificationCard
                key={notif.id}
                title={notif.title}
                description={notif.message}
                time={new Date(notif.createdAt).toLocaleDateString()}
                icon={<Info size={20} color={primary} />}
                bgColor="#F0FDF4"
                isUrgent={notif.type === 'alert' || notif.title?.toLowerCase().includes('urgent')}
              />
            ))}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function NotificationCard({ title, description, time, icon, bgColor, isUrgent }: any) {
  return (
    <TouchableOpacity style={styles.notifItem} activeOpacity={0.7}>
      <View style={[styles.iconWrap, { backgroundColor: bgColor }]}>
        {icon}
      </View>
      <View style={styles.notifInfo}>
        <View style={styles.notifTitleRow}>
          <Text style={[styles.notifTitle, isUrgent && { color: '#B91C1C' }]}>{title}</Text>
          <Text style={styles.notifTime}>{time}</Text>
        </View>
        <Text style={styles.notifDesc}>{description}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  settingsBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20 },
  sectionHeader: { marginBottom: 20 },
  sectionTitle: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 },
  notifItem: {
    flexDirection: 'row', gap: 15, padding: 16,
    backgroundColor: 'white', borderRadius: 20, marginBottom: 12,
    borderWidth: 1, borderColor: '#F1F5F9'
  },
  iconWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  notifInfo: { flex: 1, gap: 4 },
  notifTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  notifTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', flex: 1 },
  notifTime: { fontSize: 11, color: '#94A3B8', marginLeft: 8 },
  notifDesc: { fontSize: 13, color: '#64748B', lineHeight: 18 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 40 },
  emptyIconBox: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: '#F1F5F9' },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A', marginBottom: 12 },
  emptyDesc: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 22 },
});
