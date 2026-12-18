import { SettingsEmptyPlaceholder } from '@/settings/components/SettingsEmptyPlaceholder';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { DropdownMenuItemsContainer } from '@/ui/layout/dropdown/components/DropdownMenuItemsContainer';
import { DropdownMenuSearchInput } from '@/ui/layout/dropdown/components/DropdownMenuSearchInput';
import { DropdownMenuSeparator } from '@/ui/layout/dropdown/components/DropdownMenuSeparator';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  type Agent,
  type ApiKeyForRole,
  FindManyAgentsDocument,
  GetApiKeysDocument,
} from '~/generated-metadata/graphql';
import { normalizeSearchText } from '~/utils/normalizeSearchText';

import styles from './SettingsRoleAssignmentEntityPickerDropdown.module.css';

type EntityData = Agent | ApiKeyForRole;

type SettingsRoleAssignmentEntityPickerDropdownProps = {
  entityType: 'agent' | 'apiKey';
  excludedIds: string[];
  onSelect: (entity: EntityData) => void;
};

export const SettingsRoleAssignmentEntityPickerDropdown = ({
  entityType,
  excludedIds,
  onSelect,
}: SettingsRoleAssignmentEntityPickerDropdownProps) => {
  const [searchFilter, setSearchFilter] = useState('');
  const { t } = useLingui();

  const isAgent = entityType === 'agent';

  const { data: agentsData, loading: agentsLoading } = useQuery(
    FindManyAgentsDocument,
    {
      skip: !isAgent,
    },
  );
  const { data: apiKeysData, loading: apiKeysLoading } = useQuery(
    GetApiKeysDocument,
    {
      skip: isAgent,
    },
  );

  const loading = isAgent ? agentsLoading : apiKeysLoading;

  const entities = useMemo(() => {
    return ((isAgent
      ? agentsData?.findManyAgents.filter((agent) => agent.isCustom)
      : apiKeysData?.apiKeys) || []) as EntityData[];
  }, [isAgent, agentsData?.findManyAgents, apiKeysData?.apiKeys]);

  const placeholder = isAgent ? t`Search agents` : t`Search API keys`;

  const getEmptyStateMessage = () => {
    if (searchFilter !== '') {
      return isAgent
        ? t`No agents match your search`
        : t`No API keys match your search`;
    } else {
      return isAgent ? t`No agents available` : t`No API keys available`;
    }
  };

  const filteredEntities = useMemo(() => {
    const searchTerm = normalizeSearchText(searchFilter);
    return entities.filter((entity) => {
      const isExcluded = excludedIds.includes(entity.id);

      if (isExcluded) {
        return false;
      }

      if (isAgent) {
        const agent = entity as Agent;
        return (
          normalizeSearchText(agent.name).includes(searchTerm) ||
          normalizeSearchText(agent.label).includes(searchTerm)
        );
      } else {
        return normalizeSearchText((entity as ApiKeyForRole).name).includes(
          searchTerm,
        );
      }
    });
  }, [entities, searchFilter, excludedIds, isAgent]);

  return (
    <LegacyDropdownContent widthInPixels={GenericDropdownContentWidth.Medium}>
      <DropdownMenuSearchInput
        value={searchFilter}
        onChange={(event) => setSearchFilter(event.target.value)}
        placeholder={placeholder}
      />
      <DropdownMenuSeparator />
      <DropdownMenuItemsContainer hasMaxHeight>
        {loading ? (
          <div className={styles.loadingContainer}>{t`Loading...`}</div>
        ) : filteredEntities.length > 0 ? (
          filteredEntities.map((entity) => (
            <div
              className={styles.dropdownItem}
              key={entity.id}
              onClick={() => onSelect(entity as EntityData)}
            >
              <div className={styles.itemName}>
                {isAgent ? (entity as Agent).label : entity.name}
              </div>
            </div>
          ))
        ) : (
          <SettingsEmptyPlaceholder padding="2">
            {getEmptyStateMessage()}
          </SettingsEmptyPlaceholder>
        )}
      </DropdownMenuItemsContainer>
    </LegacyDropdownContent>
  );
};
