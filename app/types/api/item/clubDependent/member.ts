import type {MemberSeason} from "~/types/api/item/clubDependent/memberSeason";
import type {UuidItem} from "~/types/api/uuidItem";
import type {ClubLinkedItem} from "~/types/api/clubLinkedItem";
import type {ClubRole} from "~/types/api/item/club";
import type {File} from "~/types/api/item/file";
import type {PermissionTemplate} from "~/types/api/item/clubDependent/permissionTemplate";
import type {MemberControl} from "~/types/api/item/clubDependent/memberControl";

export interface Member extends UuidItem, ClubLinkedItem {
  profileImage?: File;
  profileImageBase64?: string;
  controls?: MemberControl[];
  currentSeason?: MemberSeason;
  plainPassword?: string;

  role?: ClubRole
  linkedEmail?: string

  medicalCertificateExpiration?: Date|string|null;
  medicalCertificateStatus?: string
  clubNewsletter?: boolean
  permissionTemplate?: PermissionTemplate | null;

  email?: string;
  licence?: string;
  firstname?: string;
  lastname?: string;
  fullName?: string;
  gender?: string;
  birthday?: Date|string|null;
  blacklisted?: boolean;
  postal1?: string;
  postal2?: string;
  postal3?: string;
  zipCode?: number;
  city?: string;
  country?: string;
  phone?: string;
  mobilePhone?: string;
}
