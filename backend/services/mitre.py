import json
import os
import hashlib
from datetime import datetime
from typing import Dict, List, Any, Optional

MITRE_DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "mitre", "enterprise-attack.json")

class MitreService:
    def __init__(self):
        self.metadata = {}
        self.objects_by_stix_id = {}
        self.objects_by_attack_id = {}
        self.tactics = {}
        self.techniques = {}
        self.subtechniques = {}
        self.relationships = []
        self.loaded = False
        
    def _extract_attack_id(self, obj: Dict) -> Optional[str]:
        if "external_references" in obj:
            for ref in obj["external_references"]:
                if ref.get("source_name") == "mitre-attack":
                    return ref.get("external_id")
        return None

    def load_dataset(self):
        if not os.path.exists(MITRE_DATA_PATH):
            return False
            
        try:
            with open(MITRE_DATA_PATH, "r", encoding="utf-8") as f:
                content = f.read()
                
            data = json.loads(content)
        except Exception as e:
            self.metadata = {"error": f"Failed to load dataset: {str(e)}"}
            return False
            
        # Calculate hash
        file_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()
        
        self.metadata = {
            "attack_domain": "Enterprise",
            "attack_version": "Unknown", # will override
            "stix_version": data.get("spec_version", "2.1"),
            "source_url": "https://github.com/mitre-attack/attack-stix-data",
            "imported_at": datetime.utcnow().isoformat(),
            "dataset_hash": file_hash,
            "objects_read": len(data.get("objects", [])),
            "objects_accepted": 0,
            "objects_skipped": 0,
            "objects_revoked_deprecated": 0
        }
        
        for obj in data.get("objects", []):
            stix_id = obj.get("id")
            obj_type = obj.get("type")
            
            # Find version if this is the identity object
            if obj_type == "x-mitre-collection":
                if "x_mitre_version" in obj:
                    self.metadata["attack_version"] = obj["x_mitre_version"]

            self.objects_by_stix_id[stix_id] = obj
            
            attack_id = self._extract_attack_id(obj)
            if attack_id:
                self.objects_by_attack_id[attack_id] = obj
                
                if obj.get("revoked") or obj.get("x_mitre_deprecated"):
                    self.metadata["objects_revoked_deprecated"] += 1
                else:
                    self.metadata["objects_accepted"] += 1
                
                if obj_type == "attack-pattern":
                    if obj.get("x_mitre_is_subtechnique"):
                        self.subtechniques[attack_id] = obj
                    else:
                        self.techniques[attack_id] = obj
                elif obj_type == "x-mitre-tactic":
                    self.tactics[attack_id] = obj
            elif obj_type == "relationship":
                self.relationships.append(obj)
                self.metadata["objects_accepted"] += 1
            else:
                self.metadata["objects_skipped"] += 1
                
        self.loaded = True
        return True

    def get_health(self):
        return {
            "loaded": self.loaded,
            "metadata": self.metadata,
            "stats": {
                "techniques": len(self.techniques),
                "subtechniques": len(self.subtechniques),
                "tactics": len(self.tactics),
                "relationships": len(self.relationships)
            }
        }
        
    def _normalize_obj(self, obj):
        if not obj:
            return None
        attack_id = self._extract_attack_id(obj)
        status = "ACTIVE"
        if obj.get("revoked"):
            status = "REVOKED"
        elif obj.get("x_mitre_deprecated"):
            status = "DEPRECATED"
            
        # Get relationships (tactics for techniques)
        tactics = []
        if obj.get("type") == "attack-pattern":
            for phase in obj.get("kill_chain_phases", []):
                if phase.get("kill_chain_name") == "mitre-attack":
                    tactics.append(phase.get("phase_name"))

        return {
            "attack_id": attack_id,
            "name": obj.get("name"),
            "type": obj.get("type"),
            "status": status,
            "description": obj.get("description"),
            "stix_id": obj.get("id"),
            "x_mitre_platforms": obj.get("x_mitre_platforms", []),
            "tactics": tactics
        }

    def get_technique(self, attack_id: str):
        obj = self.objects_by_attack_id.get(attack_id)
        if obj and obj.get("type") == "attack-pattern":
            return self._normalize_obj(obj)
        return None

    def get_tactic(self, attack_id: str):
        obj = self.objects_by_attack_id.get(attack_id)
        if obj and obj.get("type") == "x-mitre-tactic":
            return self._normalize_obj(obj)
        return None
        
    def get_subtechnique(self, attack_id: str):
        return self.get_technique(attack_id)
        
    def search(self, query: str):
        q = query.lower()
        results = []
        for attack_id, obj in self.objects_by_attack_id.items():
            if obj.get("type") not in ("attack-pattern", "x-mitre-tactic"):
                continue
            name = obj.get("name", "").lower()
            if q in attack_id.lower() or q in name:
                results.append(self._normalize_obj(obj))
        return results

    def get_relationships_for(self, stix_id: str):
        rels = []
        for r in self.relationships:
            if r.get("source_ref") == stix_id or r.get("target_ref") == stix_id:
                rels.append(r)
        return rels

    def get_matrix(self):
        # Build matrix: list of tactics, each with a list of techniques
        tactics_list = []
        # Sort tactics by some logic if possible, or just what we have
        for t_id, t_obj in self.tactics.items():
            t_norm = self._normalize_obj(t_obj)
            # Find techniques for this tactic
            shortname = t_obj.get("x_mitre_shortname", "")
            t_norm["shortname"] = shortname
            
            t_techs = []
            for tech_id, tech_obj in self.techniques.items():
                # A technique belongs to a tactic if kill_chain_phases matches the tactic shortname
                for phase in tech_obj.get("kill_chain_phases", []):
                    if phase.get("kill_chain_name") == "mitre-attack" and phase.get("phase_name") == shortname:
                        t_techs.append(self._normalize_obj(tech_obj))
                        break
            
            # Sort techniques by name or ID
            t_techs.sort(key=lambda x: x["name"])
            t_norm["techniques"] = t_techs
            tactics_list.append(t_norm)
            
        # We might want to sort tactics. Usually enterprise matrix has a known order, 
        # but we can sort by name or just leave as is. We'll sort by shortname just in case.
        tactics_list.sort(key=lambda x: x.get("name", ""))
        
        return tactics_list

# Singleton instance
mitre_service = MitreService()
