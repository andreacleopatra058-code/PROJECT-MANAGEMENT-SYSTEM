export const RECOMMENDATION_BY_CATEGORY = {
  System: 'SDMM',
  Infrastructure: 'IDMM',
  Security: 'DICT',
};

export function getRecommendationTypeForCategory(category) {
  return RECOMMENDATION_BY_CATEGORY[category] ?? null;
}

export function getRecommendationTypeOptions(category) {
  const type = getRecommendationTypeForCategory(category);
  return type ? [{ label: type, value: type }] : [];
}

export function buildRecommendationMinutes(item) {
  if (!item) return [];

  const minutes = [];
  const plannerName = item.assignedPlanner ?? 'Project Planner';
  const reviewerName = item.projectReviewer ?? 'Project Reviewer';
  const coordinatorName = item.projectCoordinator ?? 'Project Coordinator';

  minutes.push({
    id: `${item.id}-plan-submitted`,
    name: plannerName,
    role: 'Project Planner',
    date: item.planSubmittedDate ?? item.planApprovedDate ?? item.lastUpdated,
    status: 'Plan Submitted',
    comment: `${item.projectName} implementation plan submitted for review.`,
  });

  minutes.push({
    id: `${item.id}-plan-approved`,
    name: reviewerName,
    role: 'Project Reviewer',
    date: item.planApprovedDate ?? item.lastUpdated,
    status: 'Plan Approved',
    comment: 'Implementation plan approved and forwarded to the designated coordinator.',
  });

  if (item.recommendationStatus === 'Recommended') {
    minutes.push({
      id: `${item.id}-recommended`,
      name: coordinatorName,
      role: 'Project Coordinator',
      date: item.recommendationDate ?? item.lastUpdated,
      status: 'Provide Recommendation',
      comment: [
        item.recommendationType ? `Recommendation: ${item.recommendationType}` : null,
        item.recommendationNotes ? `Note:\n"${item.recommendationNotes}"` : null,
      ]
        .filter(Boolean)
        .join('\n\n'),
    });
  }

  return minutes;
}
