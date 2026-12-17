import React from 'react';
import { View, TouchableOpacity, StyleSheet, Image } from 'react-native';
import {
  Text,
  Badge,
  Button,
  Icon,
  colors,
  spacing,
  borderRadius,
  shadows,
} from '../../../design-system';
import { Homework } from '../types/homework.types';
import {
  formatHomeworkDate,
  getHomeworkBadgeLabel,
  getHomeworkStatusVariant,
} from '../utils/homeworkDisplay';

interface HomeworkCardProps {
  homework: Homework;
  /** Opens the detail screen with the full message and attachments. */
  onPress: () => void;
  onAcknowledge?: () => void;
  isAcknowledging?: boolean;
}

type AttachmentIcon = 'pdf' | 'image' | 'audio' | 'playCircle' | 'attachment';

const getAttachmentIcon = (type: string): AttachmentIcon => {
  switch (type) {
    case 'pdf': return 'pdf';
    case 'image': return 'image';
    case 'audio': return 'audio';
    case 'video': return 'playCircle';
    default: return 'attachment';
  }
};

const getAttachmentColor = (type: string) => {
  switch (type) {
    case 'pdf': return colors.error;
    case 'image': return colors.success;
    case 'audio': return colors.warning;
    case 'video': return colors.primary;
    default: return colors.textSecondary;
  }
};

/**
 * Summary card for the homework list. Like CircularCard, it previews the
 * message and attachments; tapping opens HomeworkDetailScreen.
 */
export const HomeworkCard: React.FC<HomeworkCardProps> = ({
  homework,
  onPress,
  onAcknowledge,
  isAcknowledging,
}) => {
  // The API sends one message for both title and description; show it once.
  const sameText = homework.title.trim() === homework.description.trim();

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={[styles.subjectTag, { backgroundColor: `${homework.subjectColor}15` }]}>
          <View style={[styles.subjectDot, { backgroundColor: homework.subjectColor }]} />
          <Text variant="caption" semibold style={{ color: homework.subjectColor }}>
            {homework.subject}
          </Text>
        </View>
        <Badge
          label={getHomeworkBadgeLabel(homework)}
          variant={getHomeworkStatusVariant(homework.status)}
          size="sm"
        />
      </View>

      <Text variant="body" semibold style={styles.title} numberOfLines={3}>
        {homework.title}
      </Text>

      {!sameText && !!homework.description && (
        <Text variant="bodySmall" color="secondary" numberOfLines={2} style={styles.description}>
          {homework.description}
        </Text>
      )}

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Icon name="calendar" size={14} color={colors.textMuted} />
          <Text variant="caption" color="muted" style={styles.metaText}>
            {homework.hasDueDate === false
              ? `Posted: ${formatHomeworkDate(homework.assignedDate)}`
              : `Due: ${formatHomeworkDate(homework.dueDate)}`}
          </Text>
        </View>
        {!!homework.teacherName && (
          <View style={styles.metaItem}>
            <Icon name="profile" size={14} color={colors.textMuted} />
            <Text variant="caption" color="muted" style={styles.metaText}>
              {homework.teacherName}
            </Text>
          </View>
        )}
        <Icon name="chevronRight" size={16} color={colors.textMuted} style={styles.chevron} />
      </View>

      {homework.attachments.length > 0 && (
        <View style={styles.attachmentsContainer}>
          {homework.attachments.map((attachment, idx) => (
            <View key={attachment.id || idx} style={styles.attachmentItem}>
              {attachment.type === 'image' && attachment.url ? (
                <Image
                  source={{ uri: attachment.url }}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
              ) : (
                <>
                  <Icon
                    name={getAttachmentIcon(attachment.type)}
                    size={18}
                    color={getAttachmentColor(attachment.type)}
                  />
                  <Text
                    variant="caption"
                    style={[styles.attachmentText, { color: getAttachmentColor(attachment.type) }]}
                  >
                    {attachment.type.toUpperCase()}
                  </Text>
                </>
              )}
            </View>
          ))}
        </View>
      )}

      {homework.status !== 'completed' && !homework.isAcknowledged && onAcknowledge && (
        <Button
          title="Mark as Complete"
          variant="secondary"
          size="sm"
          onPress={onAcknowledge}
          loading={isAcknowledging}
          fullWidth
          style={styles.acknowledgeButton}
        />
      )}

      {homework.isAcknowledged && homework.status !== 'completed' && (
        <View style={styles.acknowledgedBadge}>
          <Icon name="check" size={14} color={colors.success} />
          <Text variant="caption" style={{ color: colors.success, marginLeft: spacing.xs }}>
            Acknowledged
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.xl,
    padding: spacing.base,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  subjectTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  subjectDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  title: {
    marginBottom: spacing.xs,
  },
  description: {
    marginBottom: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.base,
  },
  metaText: {
    marginLeft: spacing.xs,
  },
  chevron: {
    marginLeft: 'auto',
  },
  attachmentsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  attachmentText: {
    marginLeft: spacing.xs,
    fontWeight: '600',
  },
  thumbnail: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  acknowledgeButton: {
    marginTop: spacing.md,
  },
  acknowledgedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
