import json
import hashlib

def flatten_and_sort(obj, parent_key='', sep='.'):
    items = []
    for k, v in obj.items():
        new_key = f"{parent_key}{sep}{k}" if parent_key else k
        if isinstance(v, dict):
            items.extend(flatten_and_sort(v, new_key, sep=sep).items())
        else:
            items.append((new_key, v))
    return dict(items)

def flatten_to_string(json_data):
    # Flatten
    flat_dict = flatten_and_sort(json_data)
    # Sort keys by ASCII and join
    return "&".join([f"{k}={flat_dict[k]}" for k in sorted(flat_dict.keys())])

# Usage
# data = {"b": 2, "a": {"d": 4, "c": 3}}
data = json.load(open("utils/onboarding.json"))  # Load your JSON data from a file or other source
# print(flatten_to_string(data))
flattened_string = flatten_to_string(data)
# Encode string to bytes (required for hashing)
string_bytes = flattened_string.encode('utf-8')
# Generate SHA-256 hash
hash_object = hashlib.sha256(string_bytes)
# Convert to hexadecimal string
hex_hash = hash_object.hexdigest()

print(hex_hash)